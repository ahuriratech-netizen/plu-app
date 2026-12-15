const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("plu", {
  onEvents: (cb) => ipcRenderer.on("events", (_e, batch) => cb(batch)),
  getState: () => ipcRenderer.invoke("state"),
  startProc: (id) => ipcRenderer.invoke("proc:start", id),
  stopProc: (id) => ipcRenderer.invoke("proc:stop", id),
  restartProc: (id) => ipcRenderer.invoke("proc:restart", id),
  sendInput: (id, text) => ipcRenderer.invoke("proc:input", id, text),
  addCustom: (cfg) => ipcRenderer.invoke("proc:add", cfg),
  removeProc: (id) => ipcRenderer.invoke("proc:remove", id),
  clearOutput: (id) => ipcRenderer.invoke("proc:clear", id),
  fileDiff: (file) => ipcRenderer.invoke("git:diff", file),
  commitShow: (hash) => ipcRenderer.invoke("git:show", hash),
  openFile: (file) => ipcRenderer.invoke("open:file", file),
  openUrl: (url) => ipcRenderer.invoke("open:url", url),
  refreshDb: () => ipcRenderer.invoke("db:refresh"),
  reportList: () => ipcRenderer.invoke("report:list"),
  reportGet: (id) => ipcRenderer.invoke("report:get", id),
  reportBuild: (id) => ipcRenderer.invoke("report:build", id),
  reportExport: (id, fmt) => ipcRenderer.invoke("report:export", id, fmt),
});
