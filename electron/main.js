const { app, BrowserWindow, Menu, ipcMain } = require("electron")
const path = require("path")
const fs = require("fs")
const http = require("http")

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

      let filePath = path.join(dir, url === "/" ? "index.html" : url)
      filePath = path.normalize(filePath)

      if (!filePath.startsWith(dir)) {
        res.writeHead(403)
        res.end("Forbidden")
        return
      }

      const ext = path.extname(filePath)
      const hasExtension = ext !== ""

      try {
        const stat = fs.statSync(filePath)
        if (stat.isDirectory()) throw new Error("is directory")
      } catch {
        if (!hasExtension) {
          const htmlPath = path.join(dir, url + ".html")
          if (fs.existsSync(htmlPath)) {
            filePath = htmlPath
          } else {
            filePath = path.join(dir, "index.html")
          }
        } else {
          filePath = path.join(dir, "index.html")
        }
      }

      const finalExt = path.extname(filePath)
      const contentType = mimeTypes[finalExt] || "application/octet-stream"

      fs.readFile(filePath, (err, data) => {
        if (err) {
          console.error(`[serveStatic] 500: ${req.url} → ${filePath}: ${err.message}`)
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
        { role: "togglefullscreen", label: "Plein écran" },
        { type: "separator" },
        { role: "toggleDevTools", label: "Outils de développement" },
        { type: "separator" },
        { role: "zoomIn", label: "Zoom avant" },
        { role: "zoomOut", label: "Zoom arrière" },
        { role: "resetZoom", label: "Zoom par défaut" },
      ],
    },
  ])
  Menu.setApplicationMenu(menu)

  const outPath = path.join(__dirname, "..", "out")
  if (fs.existsSync(path.join(outPath, "index.html"))) {
    server = serveStatic(outPath)
    server.listen(DATA_PORT, "127.0.0.1", () => {
      mainWindow.loadURL(`http://127.0.0.1:${DATA_PORT}`)
      mainWindow.openDevTools()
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
}

app.whenReady().then(() => {
  createWindow()

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on("window-all-closed", () => {
  if (server) server.close()
  if (process.platform !== "darwin") app.quit()
})
