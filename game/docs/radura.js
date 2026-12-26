// Only the meadow rehearsal uses a tightly framed shot near ground level.
// Keep it local to the active Wasm instance. The stage closes on skip/exit.
const meadow=new WeakSet()
export function meadowShot(w,enabled){if(enabled)meadow.add(w);else meadow.delete(w)}
export const inMeadow=w=>meadow.has(w)
