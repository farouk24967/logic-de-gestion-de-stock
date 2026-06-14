use sqlx::SqlitePool;
use tauri::State;
use serde::{Deserialize, Serialize};
use crate::auth::{hash_password, verify_password};

#[derive(Serialize)]
pub struct UserSession {
    pub id: i64,
    pub username: String,
    pub role_id: Option<i64>,
}

#[derive(Serialize)]
pub struct CommandResult<T> {
    pub success: bool,
    pub data: Option<T>,
    pub error: Option<String>,
}

#[tauri::command]
pub async fn login(
    username: String,
    password: String,
    pool: State<'_, SqlitePool>,
) -> Result<CommandResult<UserSession>, String> {
    // Basic username lookup
    let user_row: Result<(i64, String, Option<i64>), sqlx::Error> = 
        sqlx::query_as("SELECT id, password_hash, role_id FROM users WHERE username = ?")
            .bind(&username)
            .fetch_one(&*pool)
            .await;

    match user_row {
        Ok((id, hash, role_id)) => {
            if verify_password(&password, &hash).unwrap_or(false) {
                Ok(CommandResult {
                    success: true,
                    data: Some(UserSession {
                        id,
                        username,
                        role_id,
                    }),
                    error: None,
                })
            } else {
                Ok(CommandResult {
                    success: false,
                    data: None,
                    error: Some("Invalid password".to_string()),
                })
            }
        }
        Err(sqlx::Error::RowNotFound) => {
            Ok(CommandResult {
                success: false,
                data: None,
                error: Some("User not found".to_string()),
            })
        }
        Err(e) => {
            Err(e.to_string())
        }
    }
}

#[tauri::command]
pub async fn register(
    username: String,
    password: String,
    role_id: Option<i64>,
    pool: State<'_, SqlitePool>,
) -> Result<CommandResult<UserSession>, String> {
    let hash = hash_password(&password).map_err(|e| e.to_string())?;

    let result = sqlx::query("INSERT INTO users (username, password_hash, role_id) VALUES (?, ?, ?)")
        .bind(&username)
        .bind(&hash)
        .bind(role_id)
        .execute(&*pool)
        .await;

    match result {
        Ok(res) => {
            Ok(CommandResult {
                success: true,
                data: Some(UserSession {
                    id: res.last_insert_rowid(),
                    username,
                    role_id,
                }),
                error: None,
            })
        }
        Err(e) => {
            Ok(CommandResult {
                success: false,
                data: None,
                error: Some(format!("Failed to register: {}", e)),
            })
        }
    }
}

#[derive(Serialize, sqlx::FromRow)]
pub struct Product {
    pub id: i64,
    pub name: String,
    pub sku: Option<String>,
    pub barcode: Option<String>,
    pub cost_price: f64,
    pub selling_price: f64,
    pub profit_margin: Option<f64>,
    pub category_id: Option<i64>,
    pub is_featured: bool,
}

#[tauri::command]
pub async fn get_products(
    pool: State<'_, SqlitePool>,
) -> Result<CommandResult<Vec<Product>>, String> {
    let result = sqlx::query_as::<_, Product>(
        "SELECT id, name, sku, barcode, cost_price, selling_price, profit_margin, category_id, is_featured FROM products ORDER BY created_at DESC"
    )
    .fetch_all(&*pool)
    .await;

    match result {
        Ok(products) => Ok(CommandResult {
            success: true,
            data: Some(products),
            error: None,
        }),
        Err(e) => Ok(CommandResult {
            success: false,
            data: None,
            error: Some(format!("Failed to fetch products: {}", e)),
        }),
    }
}

#[tauri::command]
pub async fn create_product(
    name: String,
    sku: Option<String>,
    barcode: Option<String>,
    cost_price: f64,
    selling_price: f64,
    category_id: Option<i64>,
    pool: State<'_, SqlitePool>,
) -> Result<CommandResult<i64>, String> {
    let result = sqlx::query("INSERT INTO products (name, sku, barcode, cost_price, selling_price, category_id) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(name)
        .bind(sku)
        .bind(barcode)
        .bind(cost_price)
        .bind(selling_price)
        .bind(category_id)
        .execute(&*pool)
        .await;

    match result {
        Ok(res) => Ok(CommandResult {
            success: true,
            data: Some(res.last_insert_rowid()),
            error: None,
        }),
        Err(e) => Ok(CommandResult {
            success: false,
            data: None,
            error: Some(format!("Failed to create product: {}", e)),
        }),
    }
}
