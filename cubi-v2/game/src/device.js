// Phones and tablets: steered with a finger, and with a much smaller graphics card. They get the same reef with simpler
// copies nearer by, a smaller shadow picture and larger buttons. ?light and ?full force one or the other.
// The tests read the reef without a browser: then it is the full one.
const query=new URLSearchParams(globalThis.location?.search)
export const touch=!!globalThis.matchMedia?.('(pointer:coarse)').matches,light=query.has('light')||touch&&!query.has('full')
