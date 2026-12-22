// A timer that keeps its pace while the tab is in the background (timers of a hidden page run once a second at most).
let timer: ReturnType<typeof setInterval> | undefined
onmessage = (event: MessageEvent<number>) => {
  clearInterval(timer)
  timer = setInterval(() => postMessage(null), event.data)
}
