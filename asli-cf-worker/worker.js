/**
 * Entry point. data.json holds the lists and is not in git: make it with
 *   cd asli-backend && python -m scripts.export_worker
 */
import DATA from "./data.json";
import { createWorker } from "./handler.js";

export default createWorker(DATA);
