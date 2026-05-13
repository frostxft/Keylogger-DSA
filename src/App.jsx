import { useState, useEffect, useRef, useMemo, useCallback } from "react"
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"

class TrieNode {
  constructor() {
    this.children = {}
    this.isEnd = false
    this.frequency = 0
  }
}

class Trie {
  constructor() {
    this.root = new TrieNode()
  }

  insert(word) {
    let node = this.root
    const cleaned = word.toLowerCase().replace(/^[^\w]+|[^\w]+$/g, "")
    if (!cleaned) return
    for (const char of cleaned) {
      if (!node.children[char]) node.children[char] = new TrieNode()
      node = node.children[char]
    }
    node.isEnd = true
    node.frequency += 1
  }

  getTopWords(limit) {
    const words = []
    const collect = (node, prefix) => {
      if (node.isEnd) words.push({ word: prefix, count: node.frequency })
      Object.entries(node.children).forEach(([char, child]) => collect(child, prefix + char))
    }
    collect(this.root, "")
    return words.sort((a, b) => b.count - a.count || a.word.localeCompare(b.word)).slice(0, limit)
  }
}

const SPECIAL_KEYS = new Set(["Enter", "Shift", "Control", "Alt", "Tab", "Escape", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "CapsLock", "Meta"])
const KEYBOARD_ROWS = [["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"], ["A", "S", "D", "F", "G", "H", "J", "K", "L"], ["Z", "X", "C", "V", "B", "N", "M"]]

const formatDuration = (seconds) => {
  const mins = String(Math.floor(seconds / 60)).padStart(2, "0")
  const secs = String(seconds % 60).padStart(2, "0")
  return `${mins}:${secs}`
}

const formatTime = (timestamp) => new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })

const EmptyState = ({ label = "Start typing to see data" }) => (
  <div className="text-slate-500 text-sm text-center py-10">{label}</div>
)

const Card = ({ title, children, className = "" }) => (
  <section className={`bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-md mb-6 ${className}`}>
    {title ? <h2 className="text-lg font-bold text-white mb-4">{title}</h2> : null}
    {children}
  </section>
)

export default function App() {
  const [consented, setConsented] = useState(false)
  const [summaryOpen, setSummaryOpen] = useState(false)
  const [typedText, setTypedText] = useState("")
  const [events, setEvents] = useState([])
  const [keyFrequency, setKeyFrequency] = useState(() => new Map())
  const [digraphFrequency, setDigraphFrequency] = useState(() => new Map())
  const [keydownTimestamps, setKeydownTimestamps] = useState([])
  const [wpmQueue, setWpmQueue] = useState([])
  const [correctionStack, setCorrectionStack] = useState([])
  const [wordTimestamps, setWordTimestamps] = useState([])
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [clockTick, setClockTick] = useState(Date.now())
  const [copyStatus, setCopyStatus] = useState("")

  const textareaRef = useRef(null)
  const logRef = useRef(null)
  const sessionStartRef = useRef(null)
  const lastEventTimeRef = useRef(null)
  const lastKeydownRef = useRef(null)
  const previousWordsRef = useRef(0)

  const clearSessionData = useCallback(() => {
    setTypedText("")
    setEvents([])
    setKeyFrequency(new Map())
    setDigraphFrequency(new Map())
    setKeydownTimestamps([])
    setWpmQueue([])
    setCorrectionStack([])
    setWordTimestamps([])
    setElapsedSeconds(0)
    setClockTick(Date.now())
    setCopyStatus("")
    lastEventTimeRef.current = null
    lastKeydownRef.current = null
    previousWordsRef.current = 0
  }, [])

  const resetToConsent = useCallback(() => {
    clearSessionData()
    setSummaryOpen(false)
    setConsented(false)
    sessionStartRef.current = null
  }, [clearSessionData])

  const startSession = useCallback(() => {
    clearSessionData()
    sessionStartRef.current = Date.now()
    setConsented(true)
    setSummaryOpen(false)
  }, [clearSessionData])

  useEffect(() => {
    if (!consented || summaryOpen) return undefined
    const interval = setInterval(() => {
      const now = Date.now()
      setClockTick(now)
      setElapsedSeconds(sessionStartRef.current ? Math.floor((now - sessionStartRef.current) / 1000) : 0)
    }, 1000)
    return () => clearInterval(interval)
  }, [consented, summaryOpen])

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [events])

  const addEvent = useCallback((key, type) => {
    const now = Date.now()
    const delta = lastEventTimeRef.current ? now - lastEventTimeRef.current : 0
    lastEventTimeRef.current = now
    setEvents((current) => [...current, { key, type, timestamp: now, delta }])

    if (type !== "keydown") return

    setKeydownTimestamps((current) => [...current, now])
    setWpmQueue((current) => {
      const queue = [...current, now]
      if (queue.length > 8) queue.shift()
      return queue
    })
    setKeyFrequency((current) => {
      const next = new Map(current)
      next.set(key, (next.get(key) || 0) + 1)
      return next
    })
    setDigraphFrequency((current) => {
      const next = new Map(current)
      if (lastKeydownRef.current) {
        const pair = `${lastKeydownRef.current}${key}`
        next.set(pair, (next.get(pair) || 0) + 1)
      }
      lastKeydownRef.current = key
      return next
    })
    if (key === "Backspace") {
      setCorrectionStack((current) => {
        const stack = [...current]
        stack.push(textareaRef.current ? textareaRef.current.selectionStart : 0)
        return stack
      })
    }
  }, [])

  const handleChange = useCallback((event) => {
    const value = event.target.value
    setTypedText(value)
    const wordCount = value.trim().split(/\s+/).filter(Boolean).length
    if (wordCount > previousWordsRef.current) {
      setWordTimestamps((current) => [...current, ...Array.from({ length: wordCount - previousWordsRef.current }, () => Date.now())])
    }
    previousWordsRef.current = wordCount
  }, [])

  const trie = useMemo(() => {
    const next = new Trie()
    typedText.split(/\s+/).filter(Boolean).forEach((word) => next.insert(word))
    return next
  }, [typedText])

  const visibleEvents = useMemo(() => events.slice(-20), [events])
  const totalKeystrokes = keydownTimestamps.length
  const backspaceCount = keyFrequency.get("Backspace") || 0
  const specialKeyCount = useMemo(() => Array.from(SPECIAL_KEYS).reduce((sum, key) => sum + (keyFrequency.get(key) || 0), 0), [keyFrequency])
  const liveWpm = useMemo(() => wordTimestamps.filter((timestamp) => timestamp >= clockTick - 60000).length, [wordTimestamps, clockTick])
  const averageWpm = useMemo(() => {
    const words = typedText.trim().split(/\s+/).filter(Boolean).length
    return Math.round(words / Math.max(elapsedSeconds / 60, 1 / 60))
  }, [typedText, elapsedSeconds])
  const topKeys = useMemo(() => Array.from(keyFrequency.entries()).map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key)), [keyFrequency])
  const topWords = useMemo(() => trie.getTopWords(10), [trie])
  const topDigraphs = useMemo(() => Array.from(digraphFrequency.entries()).map(([pair, count]) => ({ pair, count })).sort((a, b) => b.count - a.count || a.pair.localeCompare(b.pair)).slice(0, 10), [digraphFrequency])
  const rhythmData = useMemo(() => {
    if (!sessionStartRef.current) return []
    const buckets = new Map()
    keydownTimestamps.forEach((timestamp) => {
      const elapsed = Math.floor((timestamp - sessionStartRef.current) / 1000)
      const bucket = Math.floor(elapsed / 5) * 5
      buckets.set(bucket, (buckets.get(bucket) || 0) + 1)
    })
    return Array.from(buckets.entries()).sort((a, b) => a[0] - b[0]).map(([seconds, count]) => ({ seconds, count }))
  }, [keydownTimestamps])
  const currentWindow = useMemo(() => {
    const end = elapsedSeconds
    const start = Math.max(0, end - 5)
    const count = keydownTimestamps.filter((timestamp) => {
      if (!sessionStartRef.current) return false
      const seconds = (timestamp - sessionStartRef.current) / 1000
      return seconds >= start && seconds <= end
    }).length
    return { start, end, count }
  }, [keydownTimestamps, elapsedSeconds])
  const maxLetterPresses = useMemo(() => Math.max(0, ...KEYBOARD_ROWS.flat().map((key) => (keyFrequency.get(key) || 0) + (keyFrequency.get(key.toLowerCase()) || 0))), [keyFrequency])
  const summaryText = useMemo(() => [
    "Browser-Based Keylogger Simulator Session Summary",
    `Total session duration: ${formatDuration(elapsedSeconds)}`,
    `Total keystrokes: ${totalKeystrokes}`,
    `Average WPM: ${averageWpm}`,
    `Top 5 keys: ${topKeys.slice(0, 5).map((item) => `${item.key} (${item.count})`).join(", ") || "None"}`,
    `Top 5 words: ${topWords.slice(0, 5).map((item) => `${item.word} (${item.count})`).join(", ") || "None"}`,
    `Backspace count: ${backspaceCount}`,
    `Special key count: ${specialKeyCount}`,
  ].join("\n"), [elapsedSeconds, totalKeystrokes, averageWpm, topKeys, topWords, backspaceCount, specialKeyCount])

  const heatColor = useCallback((count) => {
    if (!count || !maxLetterPresses) return "rgb(51, 65, 85)"
    const intensity = count / maxLetterPresses
    return `rgb(${Math.round(80 + intensity * 175)}, ${Math.round(90 - intensity * 50)}, ${Math.round(105 - intensity * 70)})`
  }, [maxLetterPresses])

  const copySummary = useCallback(async () => {
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) {
        setCopyStatus("Clipboard unavailable")
        return
      }
      await navigator.clipboard.writeText(summaryText)
      setCopyStatus("Copied")
    } catch {
      setCopyStatus("Clipboard unavailable")
    }
  }, [summaryText])

  if (!consented) {
    return (
      <main className="min-h-screen bg-slate-900 flex items-center justify-center">
        <section className="bg-slate-800 border border-slate-700 rounded-2xl p-10 max-w-lg w-full shadow-2xl text-center">
          <h1 className="text-3xl font-bold text-white mb-4">Browser-Based Keylogger Simulator for Keystroke Analysis and Cybersecurity Awareness</h1>
          <p className="text-slate-300 text-sm mb-4 leading-relaxed">This educational simulator captures keydown and keyup events only while you type inside one visible textarea. It helps analyze typing rhythm, key frequency, corrections, and cybersecurity risk in a transparent way.</p>
          <p className="bg-blue-900 border border-blue-500 text-blue-200 text-sm rounded-lg p-3 mb-6 font-semibold">Everything stays in the browser, only inside the textarea. No hidden capture, storage, networking, or background monitoring is used.</p>
          <button type="button" onClick={startSession} className="bg-blue-600 hover:bg-blue-500 text-white font-bold px-8 py-3 rounded-xl text-lg w-full transition">I Understand and Consent {"\u2014"} Start Session</button>
        </section>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-slate-900 text-white font-sans">
      <div className="max-w-[1200px] mx-auto px-4 py-6">
        <header className="flex items-center justify-between bg-slate-800 px-6 py-4 rounded-xl mb-6 shadow-lg">
          <h1 className="text-2xl font-bold text-white tracking-tight">Browser-Based Keylogger Simulator</h1>
          <div className="flex items-center">
            <div className="text-xl font-mono text-blue-400 mr-4">{formatDuration(elapsedSeconds)}</div>
            <button type="button" onClick={() => setSummaryOpen(true)} className="bg-red-600 hover:bg-red-700 text-white font-semibold px-4 py-2 rounded-lg mr-2 transition">End Session</button>
            <button type="button" onClick={resetToConsent} className="bg-slate-600 hover:bg-slate-500 text-white font-semibold px-4 py-2 rounded-lg transition">Reset</button>
          </div>
        </header>

        <section className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-md mb-6">
          <label className="text-sm font-semibold text-blue-400 uppercase tracking-widest mb-2 block">Type anything here {"\u2014"} this is the only capture zone</label>
          <textarea ref={textareaRef} value={typedText} onChange={handleChange} onKeyDown={(event) => addEvent(event.key, "keydown")} onKeyUp={(event) => addEvent(event.key, "keyup")} className="w-full min-h-32 bg-slate-800 border-2 border-blue-500 text-white rounded-xl p-4 text-base focus:outline-none focus:ring-2 focus:ring-blue-400 resize-y placeholder-slate-500" placeholder="Start typing inside this visible box..." />
          <div ref={logRef} className="mt-4 max-h-48 overflow-y-auto rounded-xl border border-slate-700">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-slate-700 text-slate-300 uppercase text-xs">
                  <th className="px-4 py-2">Key</th>
                  <th className="px-4 py-2">Type</th>
                  <th className="px-4 py-2">Timestamp</th>
                  <th className="px-4 py-2">Delta</th>
                </tr>
              </thead>
              <tbody>
                {visibleEvents.length === 0 ? (
                  <tr className="bg-slate-800">
                    <td colSpan="4" className="px-4 py-2 text-slate-300 font-mono text-center">Start typing to see data</td>
                  </tr>
                ) : visibleEvents.map((event, index) => (
                  <tr key={`${event.timestamp}-${index}`} className={index % 2 === 0 ? "bg-slate-800" : "bg-slate-900"}>
                    <td className="px-4 py-2 text-slate-300 font-mono">{event.key}</td>
                    <td className="px-4 py-2 text-slate-300 font-mono">{event.type}</td>
                    <td className="px-4 py-2 text-slate-300 font-mono">{formatTime(event.timestamp)}</td>
                    <td className="px-4 py-2 text-slate-300 font-mono">{event.delta} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="grid grid-cols-2 md:grid-cols-4 gap-4 my-6">
          {[["Live WPM", liveWpm], ["Total Keystrokes", totalKeystrokes], ["Backspace Count", backspaceCount], ["Special Keys Count", specialKeyCount]].map(([label, value]) => (
            <div key={label} className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-md flex flex-col items-center justify-center">
              <div className="text-xs text-slate-400 uppercase tracking-widest mb-1">{label}</div>
              <div className="text-3xl font-bold text-blue-400">{value}</div>
            </div>
          ))}
        </section>

        <h2 className="text-xl font-bold text-white mb-4 mt-8 border-b border-slate-700 pb-2">Analytics</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card title="Key Frequency Heatmap">
            <div>
              {KEYBOARD_ROWS.map((row) => (
                <div key={row.join("")} className="flex justify-center gap-1 mb-1">
                  {row.map((key) => {
                    const count = (keyFrequency.get(key) || 0) + (keyFrequency.get(key.toLowerCase()) || 0)
                    return (
                      <div key={key} style={{ backgroundColor: heatColor(count) }} className="flex flex-col items-center justify-center rounded-md text-xs font-bold w-9 h-9">
                        <span className="text-white">{key}</span>
                        <span className="text-xs text-slate-300">{count}</span>
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </Card>

          <section className="bg-slate-800 border border-slate-700 rounded-xl p-5 mb-6">
            <h2 className="text-lg font-bold text-white mb-4">Top 10 Keys Bar Chart</h2>
            {topKeys.length === 0 ? <EmptyState /> : (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={topKeys.slice(0, 10)} layout="vertical" margin={{ top: 10, right: 24, left: 28, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis type="number" stroke="#cbd5e1" />
                  <YAxis dataKey="key" type="category" stroke="#cbd5e1" width={70} />
                  <Tooltip contentStyle={{ background: "#020617", border: "1px solid #334155", color: "#fff" }} />
                  <Bar dataKey="count" fill="#3b82f6" radius={[0, 8, 8, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </section>

          <section className="bg-slate-800 border border-slate-700 rounded-xl p-5 mb-6">
            <h2 className="text-lg font-bold text-white mb-4">Typing Rhythm Chart</h2>
            {rhythmData.length === 0 ? <EmptyState /> : (
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={rhythmData} margin={{ top: 10, right: 24, left: 0, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="seconds" stroke="#cbd5e1" />
                  <YAxis stroke="#cbd5e1" />
                  <Tooltip contentStyle={{ background: "#020617", border: "1px solid #334155", color: "#fff" }} />
                  <Line type="monotone" dataKey="count" stroke="#818cf8" strokeWidth={3} dot={{ fill: "#818cf8" }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </section>

          <section className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-md mb-6">
            <h2 className="text-lg font-bold text-white mb-4">Word Pattern Table</h2>
            {topWords.length === 0 ? <EmptyState /> : (
              <table className="w-full text-left">
                <thead className="text-slate-400 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-2">Word</th>
                    <th className="px-4 py-2">Frequency</th>
                  </tr>
                </thead>
                <tbody>
                  {topWords.map((item, index) => (
                    <tr key={item.word} className={index % 2 === 0 ? "bg-slate-800" : "bg-slate-900"}>
                      <td className="px-4 py-2 text-sm text-slate-200">{item.word}</td>
                      <td className="px-4 py-2 text-sm text-slate-200">{item.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-md mb-6">
            <h2 className="text-lg font-bold text-white mb-4">Digraph Table</h2>
            {topDigraphs.length === 0 ? <EmptyState /> : (
              <table className="w-full text-left">
                <thead className="text-slate-400 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-2">Key Pair</th>
                    <th className="px-4 py-2">Count</th>
                  </tr>
                </thead>
                <tbody>
                  {topDigraphs.map((item, index) => (
                    <tr key={item.pair} className={index % 2 === 0 ? "bg-slate-800" : "bg-slate-900"}>
                      <td className="px-4 py-2 text-sm text-slate-200">{item.pair}</td>
                      <td className="px-4 py-2 text-sm text-slate-200">{item.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <Card title="Backspace Correction Tracker card">
            <div className="text-xs text-slate-400 uppercase tracking-widest mb-1">Total backspace count</div>
            <div className="text-3xl font-bold text-blue-400">{backspaceCount}</div>
            <div className="mt-4 flex flex-col gap-1">
              {correctionStack.slice(-6).reverse().length === 0 ? <div className="text-slate-500 text-sm text-center py-10">Start typing to see data</div> : correctionStack.slice(-6).reverse().map((position, index) => <div key={`${position}-${index}`} className="bg-indigo-900 border border-indigo-500 text-indigo-200 text-xs rounded px-3 py-1 font-mono">Position {position}</div>)}
            </div>
          </Card>
        </div>

        <h2 className="text-xl font-bold text-white mb-4 mt-8 border-b border-slate-700 pb-2">DSA Visualizer</h2>
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-blue-400 mb-3 uppercase tracking-wide">Rolling WPM Queue</h3>
            <div className="flex items-center gap-1 flex-wrap">
              {wpmQueue.length === 0 ? <span className="text-slate-500 text-sm text-center py-10">Start typing to see data</span> : wpmQueue.map((timestamp, index) => (
                <span key={`${timestamp}-${index}`} className="flex items-center gap-1">
                  <span className="bg-blue-900 border border-blue-500 text-blue-200 text-xs rounded px-2 py-1 font-mono">{Math.max(0, Math.floor((timestamp - sessionStartRef.current) / 1000))}s</span>
                  {index < wpmQueue.length - 1 ? <span className="text-slate-500 text-xs">{"\u2192"}</span> : null}
                </span>
              ))}
            </div>
          </div>

          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-blue-400 mb-3 uppercase tracking-wide">Correction Stack</h3>
            <div className="flex flex-col-reverse gap-1">
              {correctionStack.slice(-6).length === 0 ? <span className="text-slate-500 text-sm text-center py-10">Start typing to see data</span> : correctionStack.slice(-6).map((position, index) => <div key={`${position}-stack-${index}`} className="bg-indigo-900 border border-indigo-500 text-indigo-200 text-xs rounded px-3 py-1 font-mono">{position}</div>)}
            </div>
          </div>

          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-blue-400 mb-3 uppercase tracking-wide">Sliding Window Visualizer</h3>
            <div className="text-sm text-slate-300">Current window: <span className="text-blue-400 font-mono">{currentWindow.start}s to {currentWindow.end}s</span></div>
            <div className="mt-2 text-sm text-slate-300">Keystroke count: <span className="text-blue-400 font-mono">{currentWindow.count}</span></div>
          </div>

          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-blue-400 mb-3 uppercase tracking-wide">Trie Visualizer</h3>
            <div className="space-y-2">
              {trie.getTopWords(3).length === 0 ? <span className="text-slate-500 text-sm text-center py-10">Start typing to see data</span> : trie.getTopWords(3).map((item) => <div key={item.word} className="font-mono text-sm text-green-400">ROOT {"\u2192"} {item.word.toUpperCase().split("").join(" \u2192 ")} {"\u2192"} {item.count}</div>)}
            </div>
          </div>
        </section>

        <h2 className="text-xl font-bold text-white mb-4 mt-8 border-b border-slate-700 pb-2">Awareness Panel</h2>
        <section className="bg-slate-800 border border-slate-700 rounded-xl p-6 mb-6">
          <h2 className="text-lg font-bold text-red-400 mb-4">Why Real Keyloggers Are Dangerous</h2>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th className="text-green-400 px-4 py-2">This Simulator</th>
                  <th className="text-red-400 px-4 py-2">Real Keyloggers</th>
                </tr>
              </thead>
              <tbody>
                {[["captures only textarea input", "capture all system keystrokes"], ["user consented", "run without consent"], ["no data leaves browser", "exfiltrate data to remote servers"], ["visible and transparent", "hidden from user"]].map(([left, right], index) => (
                  <tr key={left} className={index % 2 === 0 ? "bg-slate-800" : "bg-slate-900"}>
                    <td className="px-4 py-2 text-sm text-slate-200">{left}</td>
                    <td className="px-4 py-2 text-sm text-slate-200">{right}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div>
              <h3 className="text-sm font-semibold text-blue-400 mb-3 uppercase tracking-wide">What Attackers Learn</h3>
              <ul className="list-disc list-inside text-slate-300 text-sm space-y-1">
                <li>passwords</li>
                <li>PINs</li>
                <li>personal messages</li>
                <li>search history</li>
                <li>credit card numbers</li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-blue-400 mb-3 uppercase tracking-wide">How To Protect Yourself</h3>
              <ul className="list-disc list-inside text-slate-300 text-sm space-y-1">
                <li>enable 2FA</li>
                <li>avoid public computers for sensitive input</li>
                <li>use a password manager</li>
                <li>keep antivirus updated</li>
                <li>use on-screen virtual keyboards for passwords</li>
              </ul>
            </div>
          </div>
        </section>
      </div>

      {summaryOpen ? (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50">
          <section className="bg-slate-800 border border-slate-700 rounded-2xl p-8 max-w-md w-full shadow-2xl">
            <h2 className="text-2xl font-bold text-white mb-6 text-center">Session Summary</h2>
            {[["Total session duration", formatDuration(elapsedSeconds)], ["Total keystrokes", totalKeystrokes], ["Average WPM", averageWpm], ["Backspace count", backspaceCount], ["Special key count", specialKeyCount]].map(([label, value]) => (
              <div key={label} className="flex justify-between text-sm text-slate-300 mb-2">
                <span className="text-slate-400">{label}</span>
                <span className="text-white font-semibold">{value}</span>
              </div>
            ))}
            <div className="flex justify-between text-sm text-slate-300 mb-2">
              <span className="text-slate-400">Top 5 keys</span>
              <span className="text-white font-semibold text-right">{topKeys.slice(0, 5).map((item) => `${item.key} (${item.count})`).join(", ") || "None"}</span>
            </div>
            <div className="flex justify-between text-sm text-slate-300 mb-2">
              <span className="text-slate-400">Top 5 words</span>
              <span className="text-white font-semibold text-right">{topWords.slice(0, 5).map((item) => `${item.word} (${item.count})`).join(", ") || "None"}</span>
            </div>
            <button type="button" onClick={copySummary} className="w-full bg-slate-700 hover:bg-slate-600 text-white py-2 rounded-lg mt-4 transition">Copy Summary as Text</button>
            <button type="button" onClick={resetToConsent} className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-xl mt-2 transition">Start New Session</button>
            {copyStatus ? <div className="text-slate-400 text-sm text-center mt-3">{copyStatus}</div> : null}
          </section>
        </div>
      ) : null}
    </main>
  )
}
