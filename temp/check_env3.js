const https = require("https")

https.get("https://inventra-rosy.vercel.app/login", (res) => {
  let body = ""
  res.on("data", c => body += c)
  res.on("end", () => {
    const scripts = body.match(/src="([^"]+)"/g) || []
    const urls = scripts.map(s => s.replace('src="', "").replace('"', ""))

    let pending = urls.length
    let foundConfig = false
    let foundStore = false

    urls.forEach(url => {
      https.get("https://inventra-rosy.vercel.app" + url, (res2) => {
        let b = ""
        res2.on("data", c => b += c)
        res2.on("end", () => {
          pending--
          if (b.includes("isSupabaseConfigured")) {
            console.log("isSupabaseConfigured FOUND in:", url)
            foundConfig = true
          }
          if (b.includes("@inventra.app")) {
            console.log("@inventra.app FOUND in:", url)
            foundStore = true
          }
          if (b.includes("saveUserDataToSupabase")) {
            console.log("saveUserDataToSupabase FOUND in:", url)
          }
          if (pending === 0) {
            if (!foundConfig) console.log("isSupabaseConfigured NOT FOUND in any chunk!")
            if (!foundStore) console.log("@inventra.app NOT FOUND in any chunk!")
            console.log("Checked", urls.length, "chunks")
          }
        })
      })
    })
  })
})
