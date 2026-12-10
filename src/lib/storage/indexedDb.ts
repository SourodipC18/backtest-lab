import type { MarketDataset } from "@/types/market";

const DB_NAME = "backtestlab-db";
const DB_VERSION = 1;
const STORE_DATASETS = "datasets";
const STORE_STRATEGIES = "strategies";
const STORE_EXPERIMENTS = "experiments";

function isIndexedDbAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIndexedDbAvailable()) {
      reject(new Error("IndexedDB is unavailable in this environment."));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_DATASETS)) {
        db.createObjectStore(STORE_DATASETS, { keyPath: "metadata.id" });
      }
      if (!db.objectStoreNames.contains(STORE_STRATEGIES)) {
        db.createObjectStore(STORE_STRATEGIES, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_EXPERIMENTS)) {
        db.createObjectStore(STORE_EXPERIMENTS, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Failed to open IndexedDB."));
  });
}

export async function loadPersistedDatasets(): Promise<MarketDataset[]> {
  if (!isIndexedDbAvailable()) return [];
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DATASETS, "readonly");
    const store = tx.objectStore(STORE_DATASETS);
    const req = store.getAll();
    req.onsuccess = () => {
      db.close();
      resolve((req.result as MarketDataset[]) ?? []);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error("Failed to read datasets from IndexedDB."));
    };
  });
}

export async function savePersistedDataset(dataset: MarketDataset): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DATASETS, "readwrite");
    const store = tx.objectStore(STORE_DATASETS);
    const req = store.put(dataset);
    req.onsuccess = () => {
      db.close();
      resolve();
    };
    req.onerror = () => {
      db.close();
      const err = req.error;
      if (err && err.name === "QuotaExceededError") {
        reject(
          new Error(
            "Browser IndexedDB storage quota exceeded. Delete unused datasets before importing more."
          )
        );
      } else {
        reject(err ?? new Error("Failed to save dataset to IndexedDB."));
      }
    };
  });
}

export async function deletePersistedDataset(id: string): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DATASETS, "readwrite");
    const store = tx.objectStore(STORE_DATASETS);
    const req = store.delete(id);
    req.onsuccess = () => {
      db.close();
      resolve();
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error("Failed to delete dataset from IndexedDB."));
    };
  });
}

import type { StrategyDefinition } from "@/types/strategy";

export async function loadPersistedStrategies(): Promise<StrategyDefinition[]> {
  if (!isIndexedDbAvailable()) return [];
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_STRATEGIES, "readonly");
    const store = tx.objectStore(STORE_STRATEGIES);
    const req = store.getAll();
    req.onsuccess = () => {
      db.close();
      resolve((req.result as StrategyDefinition[]) ?? []);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error("Failed to read strategies from IndexedDB."));
    };
  });
}

export async function savePersistedStrategy(strategy: StrategyDefinition): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_STRATEGIES, "readwrite");
    const store = tx.objectStore(STORE_STRATEGIES);
    const req = store.put(strategy);
    req.onsuccess = () => {
      db.close();
      resolve();
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error("Failed to save strategy to IndexedDB."));
    };
  });
}

export async function deletePersistedStrategy(id: string): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_STRATEGIES, "readwrite");
    const store = tx.objectStore(STORE_STRATEGIES);
    const req = store.delete(id);
    req.onsuccess = () => {
      db.close();
      resolve();
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error("Failed to delete strategy from IndexedDB."));
    };
  });
}

import type { ExperimentRecord } from "@/types/experiment";

export async function loadPersistedExperiments(): Promise<ExperimentRecord[]> {
  if (!isIndexedDbAvailable()) return [];
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_EXPERIMENTS, "readonly");
    const store = tx.objectStore(STORE_EXPERIMENTS);
    const req = store.getAll();
    req.onsuccess = () => {
      db.close();
      const list = (req.result as ExperimentRecord[]) ?? [];
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      resolve(list);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error("Failed to read experiments from IndexedDB."));
    };
  });
}

export async function savePersistedExperiment(
  experiment: ExperimentRecord
): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_EXPERIMENTS, "readwrite");
    const store = tx.objectStore(STORE_EXPERIMENTS);
    const req = store.put(experiment);
    req.onsuccess = () => {
      db.close();
      resolve();
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error("Failed to save experiment to IndexedDB."));
    };
  });
}

export async function deletePersistedExperiment(id: string): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_EXPERIMENTS, "readwrite");
    const store = tx.objectStore(STORE_EXPERIMENTS);
    const req = store.delete(id);
    req.onsuccess = () => {
      db.close();
      resolve();
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error("Failed to delete experiment from IndexedDB."));
    };
  });
}
