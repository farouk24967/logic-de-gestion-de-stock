const { contextBridge, ipcRenderer } = require("electron")

contextBridge.exposeInMainWorld("electronStorage", {
  get: (key) => ipcRenderer.invoke("storage:get", key),
  set: (key, data) => ipcRenderer.invoke("storage:set", key, data),
  remove: (key) => ipcRenderer.invoke("storage:remove", key),
  keys: () => ipcRenderer.invoke("storage:keys"),
})
