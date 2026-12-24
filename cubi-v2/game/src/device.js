// Phones and tablets: steered with a finger, and with a much smaller graphics card. They get the same reef with simpler
// copies nearer by, a smaller shadow picture and larger buttons. ?light and ?full force one or the other.
// The tests read the reef without a browser: then it is the full one.
const query=new URLSearchParams(globalThis.location?.search)
// iPhone and iPad (iPads report themselves as a Mac with a touch screen). Safari there gives a page far less memory than
// Android or a computer, so the picture stays at most twice as fine and the models keep smaller pictures.
export const ios=/iP(hone|ad|od)/.test(globalThis.navigator?.userAgent||'')||globalThis.navigator?.platform==='MacIntel'&&globalThis.navigator?.maxTouchPoints>1
export const touch=!!globalThis.matchMedia?.('(pointer:coarse)').matches,light=query.has('light')||touch&&!query.has('full')
