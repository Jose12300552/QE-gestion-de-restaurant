// src/lib/api.ts
const API_URL = 'http://localhost:5000/api';

// ==========================================
// INVENTARIO (ya existente - NO TOCAR)
// ==========================================
export const inventoryAPI = {
  getAll: async () => {
    const response = await fetch(`${API_URL}/inventory`);
    if (!response.ok) throw new Error('Error al obtener inventario');
    return response.json();
  },

  create: async (item: {
    name: string;
    quantity: number;
    unit: string;
    minStock: number;
    category: string;
    price: number;
  }) => {
    const response = await fetch(`${API_URL}/inventory`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    });
    if (!response.ok) throw new Error('Error al crear item');
    return response.json();
  },

  update: async (id: string, item: {
    name: string;
    quantity: number;
    unit: string;
    minStock: number;
    category: string;
    price: number;
  }) => {
    const response = await fetch(`${API_URL}/inventory/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    });
    if (!response.ok) throw new Error('Error al actualizar item');
    return response.json();
  },

  delete: async (id: string) => {
    const response = await fetch(`${API_URL}/inventory/${id}`, {
      method: 'DELETE',
    });
    if (!response.ok) throw new Error('Error al eliminar item');
    return response.json();
  },
};

// ==========================================
// MESAS (AGREGAR ESTO NUEVO)
// ==========================================
export const tablesAPI = {
  // Obtener todas las mesas
  getAll: async () => {
    const response = await fetch(`${API_URL}/tables`);
    if (!response.ok) throw new Error('Error al obtener mesas');
    return response.json();
  },

  // Crear nueva mesa
  create: async (table: {
    table_number: number;
    capacity: number;
  }) => {
    const response = await fetch(`${API_URL}/tables`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(table),
    });
    if (!response.ok) throw new Error('Error al crear mesa');
    return response.json();
  },

  // Actualizar mesa
  update: async (id: string, table: {
    table_number: number;
    capacity: number;
    status?: string;
  }) => {
    const response = await fetch(`${API_URL}/tables/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(table),
    });
    if (!response.ok) throw new Error('Error al actualizar mesa');
    return response.json();
  },

  // Eliminar mesa
  delete: async (id: string) => {
    const response = await fetch(`${API_URL}/tables/${id}`, {
      method: 'DELETE',
    });
    if (!response.ok) throw new Error('Error al eliminar mesa');
    return response.json();
  },

  // Obtener orden activa de una mesa
  getOrder: async (tableId: string) => {
    const response = await fetch(`${API_URL}/tables/${tableId}/order`);
    if (!response.ok) throw new Error('Error al obtener orden');
    return response.json();
  },

  // Agregar item a la orden
  addItemToOrder: async (tableId: string, item: {
    table_number: number;
    inventory_item_id: string;
    name: string;
    quantity: number;
    price: number;
    category: string;
  }) => {
    const response = await fetch(`${API_URL}/tables/${tableId}/order/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    });
    if (!response.ok) throw new Error('Error al agregar item');
    return response.json();
  },

  // Eliminar item de la orden
  removeItemFromOrder: async (tableId: string, itemId: string) => {
    const response = await fetch(`${API_URL}/tables/${tableId}/order/items/${itemId}`, {
      method: 'DELETE',
    });
    if (!response.ok) throw new Error('Error al eliminar item');
    return response.json();
  },

  // Marcar orden como lista para pagar
  markReadyToPay: async (tableId: string) => {
    const response = await fetch(`${API_URL}/tables/${tableId}/order/ready-to-pay`, {
      method: 'PUT',
    });
    if (!response.ok) throw new Error('Error al marcar orden');
    return response.json();
  },

  // Pagar orden
  payOrder: async (tableId: string) => {
    const response = await fetch(`${API_URL}/tables/${tableId}/order/pay`, {
      method: 'POST',
    });
    if (!response.ok) throw new Error('Error al pagar orden');
    return response.json();
  },

  // Cancelar orden
  cancelOrder: async (tableId: string) => {
    const response = await fetch(`${API_URL}/tables/${tableId}/order`, {
      method: 'DELETE',
    });
    if (!response.ok) throw new Error('Error al cancelar orden');
    return response.json();
  },
};