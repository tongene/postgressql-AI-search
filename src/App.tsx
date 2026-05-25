import React, { useEffect, useState, useRef } from "react";
import initSqlJs, { Database, QueryExecResult } from "sql.js";
import { 
  Database as DbIcon, 
  Play, 
  Eraser, 
  Sparkles, 
  History, 
  Table as TableIcon, 
  Search,
  Code2,
  Moon,
  Info,
  ChevronRight,
  Loader2,
  Terminal
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import ReactMarkdown from "react-markdown";
import { cn } from "./lib/utils";
import { Pool } from "pg";

interface Column {
  name: string;
  type: string;
  description: string;
}

interface TableSchema {
  tableName: string;
  columns: Column[];
  createStatement: string;
}

interface SampleQuery {
  label: string;
  sql: string;
}

interface WorldData {
  worldName: string;
  description: string;
  schema: TableSchema[];
  seedData: string;
  sampleQueries: SampleQuery[];
}

export default function App() {
  const [db, setDb] = useState<Database | null>(null);
  const [query, setQuery] = useState("SELECT * FROM sqlite_master;");
  const [results, setResults] = useState<QueryExecResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [theme, setTheme] = useState("");
  const [world, setWorld] = useState<WorldData | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<"schema" | "queries">("schema");

  const resultsRef = useRef<HTMLDivElement>(null);

  // Initialize DB
  useEffect(() => {
    const init = async () => {
      try {
        const SQL = await initSqlJs({
          // Use unpkg for more reliable WASM loading
          locateFile: (file) => `https://unpkg.com/sql.js@1.14.1/dist/${file}`,
        });
        setDb(new SQL.Database());
      } catch (err) {
        console.error("SQL.js initialization error:", err);
        console.log(err)
        setError("Failed to initialize database engine.");
      }
    };
    init();
  }, []);

  const runQuery = (sqlToRun: string = query) => {
    if (!db) return;
    setError(null);
  
    try {
      const res = db.exec(sqlToRun);
      setResults(res);
      setHistory((prev) => [sqlToRun, ...prev.slice(0, 19)]);
     console.log(res)
      // Auto-scroll to results
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 100);
    } catch (err: any) {
      setError(err.message);
   
      setResults([]);
    }
  };
 
  const generateWorld = async () => {
    if (!theme.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/generate-database", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme }),
      });
      const data = await response.json(); 
        
      if (data.error) throw new Error(data.error); 

      // Reset DB
      const SQL = await initSqlJs({
        locateFile: (file) => `https://unpkg.com/sql.js@1.14.1/dist/${file}`,
      });
      const newDb = new SQL.Database();
   
      // Create tables
      data.schema.forEach((table: TableSchema) => {
        newDb.run(table.createStatement);
      });

      // Insert data 
      newDb.run(data.seedData);
       // 1. Local Database Configuration

      setDb(newDb);
      setWorld(data);
      setQuery(data.sampleQueries[0].sql);
      runQuery(data.sampleQueries[0].sql);
    } catch (err: any) {
      setError(err.message);
      console.log(err.message)
    } finally {
      setLoading(false);
    }   
  };

  const clearResults = () => {
    setResults([]);
    setError(null);
  };
 
  return (
    <div className="flex h-screen bg-zinc-950 overflow-hidden text-zinc-300 font-sans">
      {/* Sidebar */}
      <aside className="w-80 border-r border-zinc-800 flex flex-col bg-zinc-900/50">
        <div className="p-6 border-b border-zinc-800">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded bg-indigo-600 flex items-center justify-center">
              <DbIcon className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold text-white tracking-tight">MythicDB</h1>
          </div>
          
          <div className="relative group">
            <input
              type="text"
              placeholder="E.g. Cyberpunk Nexus..."
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all placeholder:text-zinc-600"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && generateWorld()}
            />
            <button
              onClick={generateWorld}
              disabled={loading || !theme.trim()}
              className="absolute right-2 top-2 p-1.5 rounded-md bg-zinc-800 hover:bg-indigo-600 disabled:opacity-50 disabled:hover:bg-zinc-800 transition-colors"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-white" />}
            </button>
          </div>
        </div>

        {/* Sidebar Content Tabs */}
        <div className="flex border-b border-zinc-800">
          <button
            onClick={() => setActiveTab("schema")}
            className={cn(
              "flex-1 py-3 text-xs font-semibold uppercase tracking-wider transition-colors border-b-2",
              activeTab === "schema" ? "text-indigo-400 border-indigo-400" : "text-zinc-500 border-transparent hover:text-zinc-300"
            )}
          >
            Schema
          </button>
          <button
            onClick={() => setActiveTab("queries")}
            className={cn(
              "flex-1 py-3 text-xs font-semibold uppercase tracking-wider transition-colors border-b-2",
              activeTab === "queries" ? "text-indigo-400 border-indigo-400" : "text-zinc-500 border-transparent hover:text-zinc-300"
            )}
          >
            Saved
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
          {world ? (
            activeTab === "schema" ? (
              <div className="space-y-6">
                {world.schema.map((table) => (
                  <div key={table.tableName} className="group">
                    <div className="flex items-center gap-2 mb-2 text-indigo-300 font-mono text-sm font-bold">
                      <TableIcon className="w-4 h-4" />
                      {table.tableName}
                    </div>
                    <ul className="space-y-1 pl-6">
                      {table.columns.map((col) => (
                        <li key={col.name} className="flex flex-col text-xs text-zinc-500 border-l border-zinc-800 ml-1 pl-3 py-1">
                          <span className="text-zinc-400 font-mono">{col.name} <span className="text-zinc-600">({col.type})</span></span>
                          <span className="text-[10px] italic opacity-0 group-hover:opacity-100 transition-opacity">{col.description}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {world.sampleQueries.map((q, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setQuery(q.sql);
                      runQuery(q.sql);
                    }}
                    className="w-full text-left p-3 rounded-lg bg-zinc-800/50 hover:bg-zinc-800 border border-zinc-800/50 hover:border-zinc-700 transition-all group"
                  >
                    <div className="text-xs font-bold text-zinc-400 mb-1 group-hover:text-indigo-300">{q.label}</div>
                    <code className="text-[10px] text-zinc-600 block line-clamp-2 leading-relaxed">{q.sql}</code>
                  </button>
                ))}
              </div>
            )
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-zinc-600">
              <Terminal className="w-12 h-12 mb-4 opacity-10" />
              <p className="text-sm">Initiate a universe to explore its data architecture.</p>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative">
        {/* Editor Section */}
        <div className="flex-none p-6 pb-2 border-b border-zinc-800 bg-zinc-950/80 backdrop-blur-sm sticky top-0 z-10">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded bg-zinc-900 border border-zinc-800">
                <Code2 className="w-5 h-5 text-indigo-400" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white tracking-tight">SQL Console</h2>
                <p className="text-xs text-zinc-500">Run queries against your universe</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={clearResults}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-zinc-800 hover:bg-zinc-800 text-xs font-medium transition-colors"
                title="Clear Results"
              >
                <Eraser className="w-4 h-4" />
              </button>
              <button
                onClick={() => runQuery()}
                className="flex items-center gap-2 px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-lg shadow-indigo-600/20 active:scale-95"
              >
                <Play className="w-4 h-4 fill-current" />
                EXECUTE
              </button>
            </div>
          </div>

          <div className="relative font-mono">
            <textarea
              className="w-full h-40 bg-zinc-900/50 border border-zinc-800 rounded-xl p-4 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500/50 transition-all resize-none shadow-inner text-indigo-50"
              spellCheck={false}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Results Section */}
        <div className="flex-1 overflow-y-auto p-6" ref={resultsRef}>
          <AnimatePresence mode="wait">
            {error && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="mb-8 p-4 bg-red-950/30 border border-red-900/50 rounded-xl flex gap-3 items-start"
              >
                <div className="w-5 h-5 rounded-full bg-red-900 flex items-center justify-center shrink-0 mt-0.5">
                  <span className="text-[10px] font-bold text-white">!</span>
                </div>
                <div className="space-y-1.5 flex-1">
                  {(() => {
                   return (
                      <>
                        <p className="text-xs font-bold text-red-400 uppercase tracking-wider">SQL Error</p>
                        <p className="text-sm text-red-200/80 font-mono leading-relaxed">{error}</p>
                      </>
                    );
                  })()}
                </div>
              </motion.div>
            )}

            {!world && !results.length && !error && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-6"
              >
                <div className="w-16 h-16 rounded-3xl bg-indigo-600/10 border border-indigo-600/20 flex items-center justify-center mb-2">
                  <Sparkles className="w-8 h-8 text-indigo-500" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-white mb-3">Welcome to MythicDB</h3>
                  <p className="text-zinc-500 leading-relaxed">
                    Type a theme on the left to materialize a fully functional SQL database. 
                    Ask for a galactic empire, a fantasy alchemy shop, or a futuristic sports league.
                  </p>
                </div>
              </motion.div>
            )}

            {results.length > 0 && (
              <div className="space-y-8 pb-12">
                {results.map((res, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="border border-zinc-800 rounded-xl overflow-hidden bg-zinc-900/20"
                  >
                    <div className="bg-zinc-800/40 px-4 py-2 border-b border-zinc-800 flex justify-between items-center">
                      <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                        RESULT SET ({res.values.length} rows)
                      </div>
                      <div className="text-[10px] font-mono text-zinc-600">
                        {new Date().toLocaleTimeString()}
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead>
                          <tr className="border-b border-zinc-800 bg-zinc-900/40">
                            {res.columns.map((col) => (
                              <th key={col} className="px-4 py-3 font-mono text-indigo-300 font-medium">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-800">
                          {res.values.map((row, rowIndex) => (
                            <tr key={rowIndex} className="hover:bg-zinc-800/30 transition-colors">
                              {row.map((cell, cellIndex) => (
                                <td key={cellIndex} className="px-4 py-3 font-mono text-zinc-400 group relative">
                                  {cell?.toString() ?? <span className="text-zinc-700 italic">NULL</span>}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </AnimatePresence>
        </div>

        {/* Global Footer / Status */}
        <footer className="h-10 border-t border-zinc-800 bg-zinc-950 px-6 flex items-center justify-between text-[10px] font-mono text-zinc-600">
          <div className="flex gap-4">
            <span className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
              DB READY
            </span>
            <span className="uppercase">SQLITE WASM 3.42.0</span>
          </div>
          {world && (
            <div className="flex gap-2 items-center">
              <span className="text-indigo-400">UNIVERSE:</span>
              <span className="text-zinc-400 uppercase">{world.worldName}</span>
            </div>
          )}
        </footer>
      </main>

      {/* Right Intelligence Panel */}
      <aside className="w-96 border-l border-zinc-800 bg-zinc-950 flex flex-col">
        <div className="p-6 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/20">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-indigo-400" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">Intel Core</span>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
          {world ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-8"
            >
              <section>
                <h3 className="text-2xl font-bold text-white mb-2 leading-tight tracking-tight">{world.worldName}</h3>
                <div className="prose prose-invert prose-sm">
                  <div className="text-zinc-400 italic leading-relaxed">
                    <ReactMarkdown>
                      {world.description}
                    </ReactMarkdown>
                  </div>
                </div>
              </section>

              <div className="h-px bg-zinc-800" />

              <section>
                <div className="flex items-center gap-2 mb-4">
                  <History className="w-4 h-4 text-zinc-500" />
                  <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Query History</h4>
                </div>
                <div className="space-y-2">
                  {history.length > 0 ? (
                    history.map((h, i) => (
                      <button
                        key={i}
                        onClick={() => setQuery(h)}
                        className="w-full p-2.5 rounded bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-left transition-all"
                      >
                        <code className="text-[10px] text-zinc-500 block truncate">{h}</code>
                      </button>
                    ))
                  ) : (
                    <p className="text-[10px] text-zinc-700 italic">No command history recorded.</p>
                  )}
                </div>
              </section>

              <section className="bg-indigo-600/5 border border-indigo-600/10 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  <h4 className="text-xs font-bold text-indigo-300 uppercase tracking-widest">AI Tip</h4>
                </div>
                <p className="text-xs text-indigo-200/60 leading-relaxed">
                  Try joining the "{world.schema[0]?.tableName}" table with other related entities to uncover hidden lore. 
                  The schema is fully referential.
                </p>
              </section>
            </motion.div>
          ) : (
            <div className="h-full flex items-center justify-center text-center p-12 text-zinc-700 border-2 border-dashed border-zinc-900 rounded-3xl">
              <div>
                <Search className="w-8 h-8 mx-auto mb-4 opacity-20" />
                <p className="text-xs text-zinc-600 font-mono uppercase tracking-widest">Awaiting Context</p>
              </div>
            </div>
          )}
        </div>
      </aside>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #27272a;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #3f3f46;
        }
      `}</style>
    </div>
  );
}
