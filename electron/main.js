const { app, BrowserWindow, Menu, ipcMain, net } = require("electron")
const path = require("path")
const fs = require("fs")
const http = require("http")
const db = require("./database")
const sync = require("./sync")

let mainWindow
let server
const DATA_PORT = 18273

function serveStatic(dir) {
  const mimeTypes = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".map": "application/json",
    ".txt": "text/plain; charset=utf-8",
  }

  return http.createServer((req, res) => {
    try {
      let url = req.url.split("?")[0].split("#")[0]
      try { url = decodeURIComponent(url) } catch { /* URL non décodable : on garde telle quelle */ }

      let filePath = path.normalize(path.join(dir, url))

      if (!filePath.startsWith(dir)) {
        res.writeHead(403)
        res.end("Forbidden")
        return
      }

      // Export statique Next (trailingSlash) : /login est un DOSSIER contenant index.html.
      // L'ancien code renvoyait alors la page d'accueil pour /login et pour tous ses fichiers : page blanche.
      const exists = (f) => { try { return fs.statSync(f).isFile() } catch { return false } }
      if (!exists(filePath)) {
        const candidates = [path.join(filePath, "index.html"), filePath + ".html"]
        const found = candidates.find(exists)
        if (found) {
          filePath = found
        } else if (path.extname(filePath) === "") {
          filePath = path.join(dir, "index.html") // route inconnue : on laisse l'application gérer
        } else {
          res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" })
          res.end("Not found")
          return
        }
      }

      const finalExt = path.extname(filePath)
      const contentType = mimeTypes[finalExt] || "application/octet-stream"

      fs.readFile(filePath, (err, data) => {
        if (err) {
          console.error(`[serveStatic] 500: ${req.url} -> ${filePath}: ${err.message}`)
          res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" })
          res.end(`Internal Server Error: ${filePath}`)
          return
        }
        res.writeHead(200, { "Content-Type": contentType })
        res.end(data)
      })
    } catch (e) {
      res.writeHead(500)
      res.end("Server Error: " + e.message)
    }
  })
}

const userDataPath = app.getPath("userData")

ipcMain.handle("storage:get", (_event, key) => {
  try {
    const filePath = path.join(userDataPath, `${key}.json`)
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, "utf-8"))
    }
  } catch (e) {
    console.error("storage:get error:", e)
  }
  return null
})

ipcMain.handle("storage:set", (_event, key, data) => {
  try {
    const filePath = path.join(userDataPath, `${key}.json`)
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8")
    return true
  } catch (e) {
    console.error("storage:set error:", e)
    return false
  }
})

ipcMain.handle("storage:remove", (_event, key) => {
  try {
    const filePath = path.join(userDataPath, `${key}.json`)
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
    return true
  } catch (e) {
    console.error("storage:remove error:", e)
    return false
  }
})

ipcMain.handle("storage:keys", () => {
  try {
    return fs.readdirSync(userDataPath)
      .filter((f) => f.endsWith(".json"))
      .map((f) => f.replace(".json", ""))
  } catch (e) {
    return []
  }
})

ipcMain.handle("db:produit:ajouter", (_event, produit) => {
  return db.ajouterProduit(produit)
})

ipcMain.handle("db:produit:modifier", (_event, id, data) => {
  db.modifierProduit(id, data)
  return true
})

ipcMain.handle("db:produit:supprimer", (_event, id) => {
  db.supprimerProduit(id)
  return true
})

ipcMain.handle("db:produit:tous", () => {
  return db.getAllProduits()
})

ipcMain.handle("db:vente:ajouter", (_event, vente) => {
  return db.ajouterVente(vente)
})

ipcMain.handle("db:vente:tous", () => {
  return db.getAllVentes()
})

ipcMain.handle("db:stats", () => {
  return db.getStats()
})

ipcMain.handle("db:logs:sync", (_event, limit) => {
  return db.getLogsSync(limit)
})

ipcMain.handle("sync:connecter", (_event, url, anonKey) => {
  return sync.connecter(url, anonKey)
})

ipcMain.handle("sync:deconnecter", () => {
  sync.deconnecter()
  return true
})

ipcMain.handle("sync:forcer", async () => {
  const result = await sync.syncToSupabase()
  const result2 = await sync.syncFromSupabase()
  return { envoi: result, reception: result2 }
})

ipcMain.handle("sync:etat", () => {
  return sync.getEtat()
})

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 600,
    title: "Inventra",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
    },
    show: false,
  })

  const menu = Menu.buildFromTemplate([
    {
      label: "Fichier",
      submenu: [
        { role: "reload", label: "Actualiser" },
        { role: "forceReload", label: "Forcer actualisation" },
        { type: "separator" },
        { role: "quit", label: "Quitter" },
      ],
    },
    {
      label: "Affichage",
      submenu: [
        { role: "togglefullscreen", label: "Plein ecran" },
        { type: "separator" },
        { role: "toggleDevTools", label: "Outils de developpement" },
        { type: "separator" },
        { role: "zoomIn", label: "Zoom avant" },
        { role: "zoomOut", label: "Zoom arriere" },
        { role: "resetZoom", label: "Zoom par defaut" },
      ],
    },
  ])
  Menu.setApplicationMenu(menu)

  const outPath = path.join(__dirname, "..", "out")
  if (app.isPackaged && fs.existsSync(path.join(outPath, "index.html"))) {
    server = serveStatic(outPath)
    server.listen(DATA_PORT, "127.0.0.1", () => {
      mainWindow.loadURL(`http://127.0.0.1:${DATA_PORT}`)
      mainWindow.once("ready-to-show", () => mainWindow.show())
    })
  } else {
    mainWindow.loadURL("http://localhost:3000")
    mainWindow.openDevTools()
    mainWindow.once("ready-to-show", () => mainWindow.show())
  }

  mainWindow.on("closed", () => {
    mainWindow = null
    if (server) {
      server.close()
      server = null
    }
  })

  mainWindow.webContents.on("did-finish-load", () => {
    sync.envoyerEtatConnexion(net.isOnline())
  })
}

app.whenReady().then(() => {
  createWindow()

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })

  sync.setOnline(net.isOnline())
  sync.startAutoSync()
})

app.on("window-all-closed", () => {
  sync.stopAutoSync()
  if (server) server.close()
  if (process.platform !== "darwin") app.quit()
})

app.on("online", () => {
  sync.setOnline(true)
})

app.on("offline", () => {
  sync.setOnline(false)
})
