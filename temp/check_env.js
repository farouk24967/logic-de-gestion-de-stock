const https = require("https")

https.get("https://inventra-rosy.vercel.app/login", (res) => {
  let body = ""
  res.on("data", c => body += c)
  res.on("end", () => {
    const m = body.match(/src="([^"]+)"/g)
    if (!m) { console.log("No scripts found"); return }
    // Find the app-specific chunk (not turbopack)
    const app = m.find(s => s.includes("0-s9tsbav8t7r"))
    if (!app) { console.log("App chunk not found"); return }
    const url = app.replace('src="', "").replace('"', "")
    https.get("https://inventra-rosy.vercel.app" + url, (res2) => {
      let b = ""
      res2.on("data", c => b += c)
      res2.on("end", () => {
        console.log("Has supabase:", b.includes("supabase"))
        console.log("Has ghehczrlefnjrpgodmtt:", b.includes("ghehczrlefnjrpgodmtt"))
        console.log("Has inventra.app:", b.includes("inventra.app"))
        console.log("Has isSupabaseConfigured:", b.includes("isSupabaseConfigured"))
        console.log("Has NEXT_PUBLIC:", b.includes("NEXT_PUBLIC"))
        console.log("Length:", b.length)
      })
    })
  })
})
