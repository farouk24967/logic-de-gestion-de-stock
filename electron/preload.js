const { contextBridge, ipcRenderer } = require("electron")

contextBridge.exposeInMainWorld("electronStorage", {
  get: (key) => ipcRenderer.invoke("storage:get", key),
  set: (key, data) => ipcRenderer.invoke("storage:set", key, data),
  remove: (key) => ipcRenderer.invoke("storage:remove", key),
  keys: () => ipcRenderer.invoke("storage:keys"),
})

contextBridge.exposeInMainWorld("inventra", {
  // Produits
  produit: {
    ajouter: (produit) => ipcRenderer.invoke("db:produit:ajouter", produit),
    modifier: (id, data) => ipcRenderer.invoke("db:produit:modifier", id, data),
    supprimer: (id) => ipcRenderer.invoke("db:produit:supprimer", id),
    tous: () => ipcRenderer.invoke("db:produit:tous"),
  },

  // Ventes
  vente: {
    ajouter: (vente) => ipcRenderer.invoke("db:vente:ajouter", vente),
    tous: () => ipcRenderer.invoke("db:vente:tous"),
  },

  // Stats et logs
  stats: () => ipcRenderer.invoke("db:stats"),
  logsSync: (limit) => ipcRenderer.invoke("db:logs:sync", limit),

  // Sync Supabase
  sync: {
    connecter: (url, anonKey) => ipcRenderer.invoke("sync:connecter", url, anonKey),
    deconnecter: () => ipcRenderer.invoke("sync:deconnecter"),
    forcer: () => ipcRenderer.invoke("sync:forcer"),
    etat: () => ipcRenderer.invoke("sync:etat"),
    onConnexionChange: (callback) => {
      ipcRenderer.on("connexion:changed", (_event, online) => callback(online))
    },
    onSyncCompleted: (callback) => {
      ipcRenderer.on("sync:completed", (_event, result) => callback(result))
    },
  },
})
