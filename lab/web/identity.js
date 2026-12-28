// Shared by the two independent clients. The orbit is drawn in two parts
// so the front arc can pass across the star without a mask or an SVG id.
function railSignet(size){
 return '<svg viewBox="0 0 48 48" width="'+size+'" height="'+size+'" aria-hidden="true" fill="none">'+
   '<path d="M4.5 36.5C-.4 28 30.6 3.9 42.2 9M18 5.6a19 19 0 0 0-12 18M30 42.4a19 19 0 0 0 12-18" stroke="#f6da9c" stroke-width="1.45"/>'+
   '<path d="M27.4 1.4 29.6 17 45 21l-16.8 6-7.7 19.4-2.2-16.7L3 26.3l16.5-6Z" fill="#fff5da"/>'+
   '<path d="m27.4 1.4-3.5 22.4L45 21l-16.8 6-7.7 19.4 3.4-22.6L3 26.3l16.5-6Z" fill="currentColor"/>'+
   '<path d="m24.7 17.5 2.5 5.4-4 7.4-2.6-5.4Z" fill="#27254a"/>'+
   '<path d="M43.5 10.5c4 8.7-32.9 37.6-39 26C13 42 43.7 18 43.5 10.5Z" fill="#ffedc9"/>'+
   '<path d="m40 2 .9 4.6L45 8l-4.1 1.4L39 14l-.9-4.6L34 8l4.1-1.4ZM9 33l.9 4L14 38l-4.1 1.1L8 43l-.8-3.9L3 38l4.2-1Z" fill="#fff"/></svg>'
}


// A custom role can travel as plain source, with no imported images. Keep
// its battle icon identifiable at 24 px without attaching an image to the pack.
function railMonogram(name,size=32){
 const mark=String(name||'').match(/[\p{L}\p{N}]/u)?.[0]||'✦'
 return '<svg class="authoredSeal" role="presentation" aria-hidden="true" viewBox="0 0 64 64" width="'+size+'" height="'+size+'" fill="none" xmlns="http://www.w3.org/2000/svg">'+
   '<path d="M9 18 31 4l23 13-1 29-21 14L10 47Z" fill="currentColor" fill-opacity=".09"/>'+
   '<path d="M10 27v-9L26 8M54 37v9L38 56M10 38v8l11 7M54 26v-8l-9-6" stroke="currentColor" stroke-width="2"/>'+
   '<path d="m33 2 1.6 5.2L40 9l-5.4 1.7L33 16l-1.7-5.3L26 9l5.3-1.8ZM32 51l1 3 3 1-3 1.1L32 59l-1-2.9L28 55l3-1Z" fill="currentColor"/>'+
   '<text x="32" y="43" text-anchor="middle" fill="currentColor" font-family="system-ui,sans-serif" font-weight="700" font-size="28">'+mark+'</text></svg>'
}
