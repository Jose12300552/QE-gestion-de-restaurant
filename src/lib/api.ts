// src/lib/api.ts
const API_URL = 'http://localhost:5000/api';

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
  // Asignar reserva a mesa
   assignReservation: async (tableId: string, reservationId: string) => {
    const response = await fetch(`${API_URL}/tables/${tableId}/assign-reservation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reservationId }),
    });
    if (!response.ok) throw new Error('Error al asignar reserva');
    return response.json();
  },
};


export const kitchenAPI = {
  // Obtener comandas activas
  getActiveOrders: async () => {
    const response = await fetch(`${API_URL}/kitchen/active-orders`);
    if (!response.ok) throw new Error('Error al obtener comandas activas');
    return response.json();
  },

  // Actualizar estado de cocina de una orden
  updateKitchenStatus: async (orderId: string, kitchen_status: string) => {
    const response = await fetch(`${API_URL}/kitchen/orders/${orderId}/kitchen-status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kitchen_status }),
    });
    if (!response.ok) throw new Error('Error al actualizar estado');
    return response.json();
  },

  // Obtener comandas despachadas
  getDispatchedOrders: async () => {
    const response = await fetch(`${API_URL}/kitchen/dispatched-orders`);
    if (!response.ok) throw new Error('Error al obtener comandas despachadas');
    return response.json();
  },

  // Retomar comanda despachada
  resumeOrder: async (orderId: string) => {
    const response = await fetch(`${API_URL}/kitchen/orders/${orderId}/resume`, {
      method: 'PUT',
    });
    if (!response.ok) throw new Error('Error al retomar comanda');
    return response.json();
  },
};

export const ordersAPI = {
  // Obtener pedidos activos
  getActiveOrders: async () => {
    const response = await fetch(`${API_URL}/orders/active-orders`);
    if (!response.ok) throw new Error('Error al obtener pedidos activos');
    return response.json();
  },

  // Despachar pedido completo
  dispatchOrder: async (orderId: string) => {
    const response = await fetch(`${API_URL}/orders/orders/${orderId}/dispatch`, {
      method: 'PUT',
    });
    if (!response.ok) throw new Error('Error al despachar pedido');
    return response.json();
  },

  // Obtener pedidos despachados
  getDispatchedOrders: async () => {
    const response = await fetch(`${API_URL}/orders/dispatched-orders`);
    if (!response.ok) throw new Error('Error al obtener pedidos despachados');
    return response.json();
  },

  // Retomar pedido despachado
  resumeOrder: async (orderId: string) => {
    const response = await fetch(`${API_URL}/orders/orders/${orderId}/resume`, {
      method: 'PUT',
    });
    if (!response.ok) throw new Error('Error al retomar pedido');
    return response.json();
  },
};

export const dessertsAPI = {
  // Obtener comandas con postres activos
  getActiveOrders: async () => {
    const response = await fetch(`${API_URL}/desserts/active-orders`);
    if (!response.ok) throw new Error('Error al obtener postres activos');
    return response.json();
  },

  // Marcar postres de una orden como enviados
  markAsSent: async (orderId: string) => {
    const response = await fetch(`${API_URL}/desserts/orders/${orderId}/mark-sent`, {
      method: 'PUT',
    });
    if (!response.ok) throw new Error('Error al marcar postres como enviados');
    return response.json();
  },

  // Obtener postres enviados
  getSentOrders: async () => {
    const response = await fetch(`${API_URL}/desserts/sent-orders`);
    if (!response.ok) throw new Error('Error al obtener postres enviados');
    return response.json();
  },

  // Retomar postres
  resumeOrder: async (orderId: string) => {
    const response = await fetch(`${API_URL}/desserts/orders/${orderId}/resume`, {
      method: 'PUT',
    });
    if (!response.ok) throw new Error('Error al retomar postres');
    return response.json();
  },
};

export const reportsAPI = {
  // Obtener ventas por rango de fechas
  getSales: async (startDate: string, endDate: string) => {
    const response = await fetch(
      `${API_URL}/reports/sales?startDate=${startDate}&endDate=${endDate}`
    );
    if (!response.ok) throw new Error('Error al obtener ventas');
    return response.json();
  },

  // Obtener productos más vendidos
  getTopProducts: async (startDate: string, endDate: string) => {
    const response = await fetch(
      `${API_URL}/reports/top-products?startDate=${startDate}&endDate=${endDate}`
    );
    if (!response.ok) throw new Error('Error al obtener productos más vendidos');
    return response.json();
  },

  // Obtener ventas por categoría
  getSalesByCategory: async (startDate: string, endDate: string) => {
    const response = await fetch(
      `${API_URL}/reports/sales-by-category?startDate=${startDate}&endDate=${endDate}`
    );
    if (!response.ok) throw new Error('Error al obtener ventas por categoría');
    return response.json();
  },

  // Obtener ventas por mesa
  getSalesByTable: async (startDate: string, endDate: string) => {
    const response = await fetch(
      `${API_URL}/reports/sales-by-table?startDate=${startDate}&endDate=${endDate}`
    );
    if (!response.ok) throw new Error('Error al obtener ventas por mesa');
    return response.json();
  },

  // Obtener resumen general
  getSummary: async (startDate: string, endDate: string) => {
    const response = await fetch(
      `${API_URL}/reports/summary?startDate=${startDate}&endDate=${endDate}`
    );
    if (!response.ok) throw new Error('Error al obtener resumen');
    return response.json();
  },

  // Obtener historial de órdenes
  getOrdersHistory: async (startDate: string, endDate: string) => {
    const response = await fetch(
      `${API_URL}/reports/orders-history?startDate=${startDate}&endDate=${endDate}`
    );
    if (!response.ok) throw new Error('Error al obtener historial');
    return response.json();
  },
};
// ==========================================
// RESERVAS (AGREGAR AL FINAL)
// ==========================================
export const reservationsAPI = {
  // Obtener todas las reservas
  getAll: async (startDate?: string, endDate?: string, status?: string) => {
    let url = `${API_URL}/reservations?`;
    if (startDate && endDate) url += `startDate=${startDate}&endDate=${endDate}&`;
    if (status) url += `status=${status}`;
    
    const response = await fetch(url);
    if (!response.ok) throw new Error('Error al obtener reservas');
    return response.json();
  },

  // Obtener una reserva por ID
  getById: async (id: string) => {
    const response = await fetch(`${API_URL}/reservations/${id}`);
    if (!response.ok) throw new Error('Error al obtener reserva');
    return response.json();
  },

  // Crear nueva reserva
  create: async (data: any) => {
    const response = await fetch(`${API_URL}/reservations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Error al crear reserva');
    return response.json();
  },

  // Actualizar reserva
  update: async (id: string, data: any) => {
    const response = await fetch(`${API_URL}/reservations/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Error al actualizar reserva');
    return response.json();
  },

  // Eliminar reserva
  delete: async (id: string) => {
    const response = await fetch(`${API_URL}/reservations/${id}`, {
      method: 'DELETE',
    });
    if (!response.ok) throw new Error('Error al eliminar reserva');
    return response.json();
  },

  // Completar reserva
  complete: async (id: string) => {
    const response = await fetch(`${API_URL}/reservations/${id}/complete`, {
      method: 'PUT',
    });
    if (!response.ok) throw new Error('Error al completar reserva');
    return response.json();
  },

  // Cancelar reserva
  cancel: async (id: string) => {
    const response = await fetch(`${API_URL}/reservations/${id}/cancel`, {
      method: 'PUT',
    });
    if (!response.ok) throw new Error('Error al cancelar reserva');
    return response.json();
  },

  // Obtener estadísticas
  getStats: async () => {
    const response = await fetch(`${API_URL}/reservations/stats/summary`);
    if (!response.ok) throw new Error('Error al obtener estadísticas');
    return response.json();
  },
  // Obtener items de una reserva
  getItems: async (reservationId: string) => {
    const response = await fetch(`${API_URL}/reservations/${reservationId}/items`);
    if (!response.ok) throw new Error('Error al obtener items de reserva');
    return response.json();
  },

  // Agregar item a una reserva
  addItem: async (reservationId: string, data: any) => {
    const response = await fetch(`${API_URL}/reservations/${reservationId}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Error al agregar item');
    return response.json();
  },

  // Eliminar item de una reserva
  deleteItem: async (reservationId: string, itemId: string) => {
    const response = await fetch(`${API_URL}/reservations/${reservationId}/items/${itemId}`, {
      method: 'DELETE',
    });
    if (!response.ok) throw new Error('Error al eliminar item');
    return response.json();
  },

};