"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { runMonteCarloSimulation } from "@/lib/quant/monteCarlo";
import { runGridOptimization } from "@/lib/quant/optimization";
import { runWalkForwardAnalysis } from "@/lib/quant/walkForward";
import type {
  QuantWorkerRequest,
  QuantWorkerResponse,
} from "@/workers/quantWorker";

export function useQuantWorker<TResult>() {
  const workerRef = useRef<Worker | null>(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TResult | null>(null);

  const cancel = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    setRunning(false);
    setProgress(0);
  }, []);

  useEffect(() => {
    return () => {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
    };
  }, []);

  const execute = useCallback(
    (request: QuantWorkerRequest) => {
      cancel();
      setRunning(true);
      setProgress(5);
      setError(null);

      if (typeof Worker !== "undefined") {
        try {
          const worker = new Worker(
            new URL("../workers/quantWorker.ts", import.meta.url),
            { type: "module" }
          );
          workerRef.current = worker;

          worker.onmessage = (event: MessageEvent<QuantWorkerResponse>) => {
            const msg = event.data;
            if (msg.type === "progress") {
              setProgress(msg.progress);
            } else if (msg.type === "result") {
              setResult(msg.payload as TResult);
              setRunning(false);
              setProgress(100);
              worker.terminate();
              workerRef.current = null;
            } else if (msg.type === "error") {
              setError(msg.error);
              setRunning(false);
              worker.terminate();
              workerRef.current = null;
            }
          };

          worker.onerror = (err) => {
            setError(err.message || "Web Worker execution error.");
            setRunning(false);
            worker.terminate();
            workerRef.current = null;
          };

          worker.postMessage(request);
          return;
        } catch {
          // Fall back to synchronous execution if worker instantiation is restricted
        }
      }

      try {
        let out: unknown = null;
        if (request.type === "monte-carlo") {
          out = runMonteCarloSimulation(request.backtest, request.params);
        } else if (request.type === "grid-optimization") {
          out = runGridOptimization(request);
        } else {
          out = runWalkForwardAnalysis(request);
        }
        setResult(out as TResult);
        setProgress(100);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Computation failed.");
      } finally {
        setRunning(false);
      }
    },
    [cancel]
  );

  return { running, progress, error, result, execute, cancel, setResult };
}
