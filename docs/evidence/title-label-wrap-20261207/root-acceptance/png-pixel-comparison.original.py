from pathlib import Path
import hashlib,json,struct,zlib,datetime,math
ROOT=Path('/mnt/development/projects/cherri-continuous-preview-title-label-wrap-11243ca6')
OUT=ROOT/'evidence/summary-visibility-diagnosis01'
def digest(path):
    data=path.read_bytes()
    return {'path':str(path),'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()}
def decode_png(path):
    original=path.read_bytes()
    assert original[:8]==b'\x89PNG\r\n\x1a\n'
    position=8; chunks=[]; compressed=bytearray()
    while position<len(original):
        length=struct.unpack('>I',original[position:position+4])[0]
        kind=original[position+4:position+8]
        data=original[position+8:position+8+length]
        crc=struct.unpack('>I',original[position+8+length:position+12+length])[0]
        assert zlib.crc32(kind+data)&0xffffffff==crc
        chunks.append({'kind':kind.decode(),'bytes':length,'crcValid':True})
        if kind==b'IHDR':
            width,height,depth,color,compression,filter_method,interlace=struct.unpack('>IIBBBBB',data)
        elif kind==b'IDAT':
            compressed.extend(data)
        else:
            assert kind==b'IEND', 'Unexpected image or animation chunk'
        position+=12+length
    assert position==len(original)
    assert (depth,color,compression,filter_method,interlace)==(8,2,0,0,0)
    bpp=3;stride=width*bpp
    stream=zlib.decompress(compressed)
    assert len(stream)==height*(stride+1)
    prior=bytearray(stride);rows=[];filter_counts={}
    for y in range(height):
        start=y*(stride+1)
        method=stream[start]
        assert 0<=method<=4
        filter_counts[method]=filter_counts.get(method,0)+1
        row=bytearray(stream[start+1:start+1+stride])
        for x in range(stride):
            left=row[x-bpp] if x>=bpp else 0
            above=prior[x]
            upper_left=prior[x-bpp] if x>=bpp else 0
            if method==0:
                predictor=0
            elif method==1:
                predictor=left
            elif method==2:
                predictor=above
            elif method==3:
                predictor=(left+above)//2
            else:
                estimate=left+above-upper_left
                dl=abs(estimate-left);da=abs(estimate-above);dul=abs(estimate-upper_left)
                predictor=left if dl<=da and dl<=dul else above if da<=dul else upper_left
            row[x]=(row[x]+predictor)&255
        rows.append(bytes(row));prior=row
    return rows,{'width':width,'height':height,'color':'RGB8','interlace':0,
                 'chunks':chunks,'filterCounts':filter_counts}
def regions(phase,expected_png,expected_result):
    png=ROOT/'evidence'/phase/'title-label-320-rtl.png'
    result=ROOT/'evidence'/phase/'result.original.json'
    assert digest(png)['sha256']==expected_png
    assert digest(result)['sha256']==expected_result
    record=json.loads(result.read_text())
    case=next(c for c in record['cases'] if c['name']=='original-shortcuts/title-label-text-320-rtl')
    rows,format_info=decode_png(png)
    output=[]
    for index in range(7):
        title=next(b for b in case['geometry']['boxes'] if b['index']==index and b['kind']=='title')
        first_label=next(b for b in case['geometry']['boxes'] if b['index']==index and b['kind']=='label')
        # The retained layout bounds give the original disclosure-only gap:
        # beneath the action title and above the first ordinary parameter.
        top=math.floor(first_label['box']['top'])-57
        bottom=math.floor(first_label['box']['top'])-12
        left,right=30,190
        assert top>title['box']['bottom'] and bottom<first_label['box']['top']
        assert left>=title['card']['left'] and right<=title['card']['right']
        assert top>=title['card']['top'] and bottom<=title['card']['bottom']
        pixels=b''.join(rows[y][left*3:right*3] for y in range(top,bottom))
        dark=[]
        for y in range(top,bottom):
            for x in range(left,right):
                if max(rows[y][x*3:x*3+3])<100:
                    dark.append((x-left,y-top))
        assert dark, 'Original region is blank'
        box=[min(p[0] for p in dark),min(p[1] for p in dark),
             max(p[0] for p in dark)+1,max(p[1] for p in dark)+1]
        output.append({'actionIndex':index,'originalTitle':title['text'],
                       'titleBox':title['box'],'firstParameter':first_label['text'],
                       'firstParameterBox':first_label['box'],'cardBox':title['card'],
                       'region':[left,top,right,bottom],'rgbBytes':len(pixels),
                       'rgbSHA256':hashlib.sha256(pixels).hexdigest(),
                       'darkPixelCount':len(dark),'darkPixelLocalBounds':box,
                       'darkMaskSHA256':hashlib.sha256(json.dumps(dark,separators=(',',':')).encode()).hexdigest()})
    return {'png':digest(png),'geometrySource':digest(result),'format':format_info,
            'regionRule':'x=[30,190), y=[floor(first ordinary label top)-57, floor(first ordinary label top)-12); bounds independently verified inside each card, below title and above label',
            'regions':output}
baseline=regions('baseline02','c98a9f8c8c7ed32e64fe2c2c35796c27844e20f3af17ca6922b85813c256647e','bb7583571a4c9c724ff19fda862a01c20bcbe2d01f1505d81e33adaeed2d5293')
candidate=regions('candidate01','0835ba89b852d01c222604cfdcef0cc5cecd7b45c63e3d4947083d03bb42f25e','e1c0b610f508b51ab0f40cd08bc27ebe1693a7f5b9b2122b04967b5e737910be')
comparisons=[]
for old,new in zip(baseline['regions'],candidate['regions']):
    comparisons.append({'actionIndex':old['actionIndex'],'title':old['originalTitle'],
                        'baselineRegion':old['region'],'candidateRegion':new['region'],
                        'fullRGBEqual':old['rgbSHA256']==new['rgbSHA256'],
                        'darkMaskEqual':old['darkMaskSHA256']==new['darkMaskSHA256'],
                        'darkCounts':[old['darkPixelCount'],new['darkPixelCount']]})
receipt={'schema':'preview-title-original-summary-pixel-comparison/1',
         'atUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),
         'scope':'READ_ONLY_ORIGINAL_PNG_BYTES_AND_RETAINED_GEOMETRY',
         'reviewer':'agent-9221ee8da3aa4f39bc7365bd8fc1d490',
         'baseline':baseline,'candidate':candidate,'comparisons':comparisons,
         'allSevenNonblank':True,'allSevenFullRGBEqual':all(c['fullRGBEqual'] for c in comparisons),
         'allSevenDarkMasksEqual':all(c['darkMaskEqual'] for c in comparisons),
         'browserInvocations':0,'packageBuilds':0,'imageEdits':0,
         'pixelsOnlyNotNewDOMOrInteractionAcceptance':True,
         'originalPNGsUnchanged':True,
         'analysisScript':digest(Path(__file__))}
out=OUT/'seven-summary-pixels.original.json'
with out.open('x')as stream:json.dump(receipt,stream,ensure_ascii=False,indent=2);stream.write('\n')
assert json.loads(out.read_text())==receipt
print(json.dumps({'receipt':digest(out),'comparisons':comparisons,'allSevenFullRGBEqual':receipt['allSevenFullRGBEqual']}))
