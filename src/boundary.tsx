import { Component, type ReactNode } from 'react'
/** A crash inside one page shows a recover card instead of a white screen. Keyed by view so navigating away resets it. */
export class PageBoundary extends Component<{ children: ReactNode; onHome: () => void }, { err: Error | null }> {
  state = { err: null as Error | null }
  static getDerivedStateFromError(err: Error) { return { err } }
  componentDidCatch(err: Error) { console.error('Page crashed:', err) }
  render() { return this.state.err ? <div className="glass rounded-2xl p-6 max-w-md"><b>Something went wrong on this page.</b><p className="text-sm text-white/55 my-2">{this.state.err.message}</p><button className="px-4 py-2 rounded-full bg-white text-black text-sm font-medium" onClick={() => { this.setState({ err: null }); this.props.onHome() }}>Back to Home</button></div> : this.props.children }
}
