// Library-only checkouts have no index.html. Serve the browser test document
// before Vite's internal fallback; imports still use Vite's real module server.
export function browserTestHost() {
    return {
        name: 'preview-browser-test-host',
        // Prebundle the dynamically imported entry before the first browser evaluation.
        config: () => ({optimizeDeps: {entries: ['src/main.ts']}}),
        configureServer(server) {
            server.middlewares.use((request, response, next) => {
                if (request.url !== '/') return next();
                response.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
                response.end('<!doctype html><html><body><div id="shortcut-preview"></div></body></html>');
            });
        },
    };
}
