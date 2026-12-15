import { invoke } from "@tauri-apps/api/core";

export type CommandResult<T> = {
  success: boolean;
  data: T | null;
  error: string | null;
};

export type Product = {
  id: number;
  name: string;
  sku: string | null;
  barcode: string | null;
  cost_price: number;
  selling_price: number;
  profit_margin: number | null;
  category_id: number | null;
  is_featured: boolean;
};

export async function getProducts(): Promise<Product[]> {
  // Check if we are running in a Tauri window to avoid crashing in standard browser during dev
  if (typeof window !== "undefined" && (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__) {
    const result = await invoke<CommandResult<Product[]>>("get_products");
    if (result.success && result.data) {
      return result.data;
    }
    throw new Error(result.error || "Failed to fetch products");
  }
  
  // Return mock data for browser preview during dev
  return [
    {
      id: 1,
      name: "Mock Product (Browser Mode)",
      sku: "MOCK-1",
      barcode: "123456789",
      cost_price: 10.0,
      selling_price: 29.99,
      profit_margin: 66.6,
      category_id: null,
      is_featured: true,
    }
  ];
}

export async function createProduct(product: Omit<Product, "id">): Promise<number> {
  if (typeof window !== "undefined" && (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__) {
    const result = await invoke<CommandResult<number>>("create_product", { ...product });
    if (result.success && result.data) {
      return result.data;
    }
    throw new Error(result.error || "Failed to create product");
  }
  return 999;
}
