const https = require("https")

// Fetch login page to get all chunk URLs
https.get("https://inventra-rosy.vercel.app/login", (res) => {
  let body = ""
  res.on("data", c => body += c)
  res.on("end", () => {
    const scripts = body.match(/src="([^"]+)"/g) || []
    const urls = scripts.map(s => s.replace('src="', "").replace('"', ""))
    console.log("Chunks found:", urls.length)
    
    let checked = 0
    let found = false
    
    urls.forEach(url => {
      https.get("https://inventra-rosy.vercel.app" + url, (res2) => {
        let b = ""
        res2.on("data", c => b += c)
        res2.on("end", () => {
          checked++
          if (b.includes("ghehczrlefnjrpgodmtt") || b.includes("inventra.app")) {
            console.log("FOUND in:", url)
            found = true
          }
          if (checked === urls.length && !found) {
            console.log("Not found in any chunk. Checking for supabase lib...")
            // Check the first large chunk for structure
            console.log("First chunk has 'supabase':", b.includes("supabase"))
            console.log("First chunk has 'createClient':", b.includes("createClient"))
            console.log("First chunk has 'isSupabaseConfigured':", b.includes("isSupabaseConfigured"))
          }
        })
      })
    })
  })
})
