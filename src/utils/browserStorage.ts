export interface StorageItem<T> {
  data: T;
  timestamp: number;
  expires?: number;
}

export class BrowserStorageManager {
  private static instance: BrowserStorageManager;
  
  public static getInstance(): BrowserStorageManager {
    if (!BrowserStorageManager.instance) {
      BrowserStorageManager.instance = new BrowserStorageManager();
    }
    return BrowserStorageManager.instance;
  }

  // Shopping cart specific methods
  public saveCart(cartId: string, cartData: any, isPersistent: boolean = false): void {
    const storage = isPersistent ? localStorage : sessionStorage;
    const item: StorageItem<any> = {
      data: cartData,
      timestamp: Date.now(),
      expires: isPersistent ? Date.now() + (7 * 24 * 60 * 60 * 1000) : undefined // 7 days for persistent
    };
    
    storage.setItem(`cart:${cartId}`, JSON.stringify(item));
    
    // Also save to cart list
    this.addToCartList(cartId, cartData.name, isPersistent);
  }

  public getCart(cartId: string): any | null {
    // Try localStorage first, then sessionStorage
    let item = this.getStorageItem(`cart:${cartId}`, localStorage);
    if (!item) {
      item = this.getStorageItem(`cart:${cartId}`, sessionStorage);
    }
    
    return item?.data || null;
  }

  public deleteCart(cartId: string): void {
    localStorage.removeItem(`cart:${cartId}`);
    sessionStorage.removeItem(`cart:${cartId}`);
    this.removeFromCartList(cartId);
  }

  public getAllCarts(): Array<{ id: string; name: string; lastModified: number; isPersistent: boolean }> {
    const persistentCarts = this.getCartList(localStorage) || [];
    const sessionCarts = this.getCartList(sessionStorage) || [];
    
    return [...persistentCarts, ...sessionCarts].sort((a, b) => b.lastModified - a.lastModified);
  }

  public syncWithServer(userId: string, serverCarts: any[]): void {
    // When user logs in, sync local carts with server
    const localCarts = this.getAllCarts();
    
    for (const localCart of localCarts) {
      const serverCart = serverCarts.find(sc => sc.name === localCart.name);
      
      if (!serverCart) {
        // Local cart doesn't exist on server - could be uploaded
        const cartData = this.getCart(localCart.id);
        if (cartData) {
          // Mark for server sync (this would be handled by the calling code)
          cartData._needsServerSync = true;
        }
      } else {
        // Cart exists on server, remove local version to avoid duplicates
        this.deleteCart(localCart.id);
      }
    }
  }

  public clearExpiredItems(): void {
    this.clearExpiredFromStorage(localStorage);
    this.clearExpiredFromStorage(sessionStorage);
  }

  // Generic storage methods
  private getStorageItem<T>(key: string, storage: Storage): StorageItem<T> | null {
    try {
      const item = storage.getItem(key);
      if (!item) return null;
      
      const parsed: StorageItem<T> = JSON.parse(item);
      
      // Check if expired
      if (parsed.expires && Date.now() > parsed.expires) {
        storage.removeItem(key);
        return null;
      }
      
      return parsed;
    } catch (error) {
      console.error('Error parsing storage item:', error);
      storage.removeItem(key);
      return null;
    }
  }

  private addToCartList(cartId: string, cartName: string, isPersistent: boolean): void {
    const storage = isPersistent ? localStorage : sessionStorage;
    const cartList = this.getCartList(storage) || [];
    
    // Remove existing entry if it exists
    const filteredList = cartList.filter(cart => cart.id !== cartId);
    
    // Add new entry
    filteredList.unshift({
      id: cartId,
      name: cartName,
      lastModified: Date.now(),
      isPersistent
    });
    
    // Keep only last 20 carts
    const trimmedList = filteredList.slice(0, 20);
    
    storage.setItem('cartList', JSON.stringify(trimmedList));
  }

  private removeFromCartList(cartId: string): void {
    [localStorage, sessionStorage].forEach(storage => {
      const cartList = this.getCartList(storage) || [];
      const filteredList = cartList.filter(cart => cart.id !== cartId);
      storage.setItem('cartList', JSON.stringify(filteredList));
    });
  }

  private getCartList(storage: Storage): Array<{ id: string; name: string; lastModified: number; isPersistent: boolean }> | null {
    try {
      const item = storage.getItem('cartList');
      return item ? JSON.parse(item) : null;
    } catch (error) {
      console.error('Error parsing cart list:', error);
      return null;
    }
  }

  private clearExpiredFromStorage(storage: Storage): void {
    const keysToRemove: string[] = [];
    
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key) continue;
      
      try {
        const item = storage.getItem(key);
        if (!item) continue;
        
        const parsed: StorageItem<any> = JSON.parse(item);
        if (parsed.expires && Date.now() > parsed.expires) {
          keysToRemove.push(key);
        }
      } catch (error) {
        // Invalid JSON, remove it
        keysToRemove.push(key);
      }
    }
    
    keysToRemove.forEach(key => storage.removeItem(key));
  }
}

// React hook for browser storage
export const useBrowserStorage = () => {
  const storage = BrowserStorageManager.getInstance();
  
  return {
    saveCart: storage.saveCart.bind(storage),
    getCart: storage.getCart.bind(storage),
    deleteCart: storage.deleteCart.bind(storage),
    getAllCarts: storage.getAllCarts.bind(storage),
    syncWithServer: storage.syncWithServer.bind(storage),
    clearExpired: storage.clearExpiredItems.bind(storage)
  };
};