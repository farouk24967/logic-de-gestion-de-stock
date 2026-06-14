mod db;
mod auth;
mod commands;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_shell::init())
    .invoke_handler(tauri::generate_handler![
        commands::login,
        commands::register,
        commands::get_products,
        commands::create_product
    ])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }

      let handle = app.handle().clone();
      tauri::async_runtime::block_on(async move {
          match db::init_db(&handle).await {
              Ok(pool) => {
                  use tauri::Manager;
                  handle.manage(pool);
                  println!("Database initialized successfully");
              }
              Err(e) => {
                  eprintln!("Failed to initialize database: {}", e);
              }
          }
      });

      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
