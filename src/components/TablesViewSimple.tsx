import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  Utensils, Plus, Minus, Trash2, DollarSign, ShoppingCart, X, Receipt, Settings, Edit,
  CalendarCheck, Users, Phone, AlertCircle
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { tablesAPI, inventoryAPI, reservationsAPI } from "@/lib/api";

interface Table {
  id: string;
  table_number: number;
  capacity: number;
  status: string;
  is_direct_sale: boolean;
}

interface OrderItem {
  id: string;
  name: string;
  quantity: number;
  price: number;
  total: number;
  category: string;
  inventory_item_id: string;
}

interface TableOrder {
  id: string;
  table_id: string;
  table_number: number;
  status: string;
  total: number;
  items: OrderItem[];
  customer_name?: string;
  reservation_id?: string;
}

interface InventoryItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  min_stock: number;
  category: string;
  price: number;
}

interface Reservation {
  id: string;
  customer_name: string;
  phone?: string;
  party_size?: number;
  reservation_date: string;
  table_id?: string;
  notes?: string;
  status: string;
}

const TablesViewSimple = () => {
  const { toast } = useToast();
  
  const [tables, setTables] = useState<Table[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [availableReservations, setAvailableReservations] = useState<Reservation[]>([]);
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [currentOrder, setCurrentOrder] = useState<TableOrder | null>(null);
  const [isComandaOpen, setIsComandaOpen] = useState(false);
  const [isReservationDialogOpen, setIsReservationDialogOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("Todos");
  const [quantities, setQuantities] = useState<{ [key: string]: number }>({});
  const [loading, setLoading] = useState(true);

  // Estados para gestión de mesas
  const [isManageDialogOpen, setIsManageDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<Table | null>(null);
  const [newTableNumber, setNewTableNumber] = useState("");
  const [newTableCapacity, setNewTableCapacity] = useState("");

  // Cargar datos iniciales
  useEffect(() => {
    loadTables();
    loadInventory();
  }, []);

  const loadTables = async () => {
    try {
      const data = await tablesAPI.getAll();
      setTables(data);
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudieron cargar las mesas",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const loadInventory = async () => {
    try {
      const data = await inventoryAPI.getAll();
      setInventory(data);
    } catch (error) {
      console.error("Error al cargar inventario:", error);
    }
  };

  const loadAvailableReservations = async () => {
    try {
      // Obtener todas las reservas
      const allReservations = await reservationsAPI.getAll();
      console.log('📋 Total de reservas:', allReservations.length);
      
      // Filtrar: SOLO pendientes y sin mesa asignada (sin filtro de fecha)
      const available = allReservations.filter((r: Reservation) => 
        r.status === 'pending' && !r.table_id
      );
      
      console.log('✅ Reservas disponibles:', available.length);
      console.log('✅ Detalle:', available);
      
      setAvailableReservations(available);
    } catch (error) {
      console.error('Error al cargar reservas:', error);
      toast({
        title: "Error",
        description: "No se pudieron cargar las reservas",
        variant: "destructive",
      });
    }
  };

  const openComanda = async (table: Table) => {
    console.log('🔵 Abriendo mesa:', table.table_number, 'Estado:', table.status);
    setSelectedTable(table);
    
    // Si la mesa está disponible, cargar reservas SIEMPRE
    if (table.status === 'available') {
      console.log('✅ Mesa disponible - Cargando reservas...');
      await loadAvailableReservations();
    }
    
    // Cargar orden activa si existe
    try {
      const order = await tablesAPI.getOrder(table.id);
      console.log('📋 Orden encontrada:', order);
      setCurrentOrder(order);
    } catch (error) {
      console.log('ℹ️ No hay orden activa');
      setCurrentOrder(null);
    }
    
    setIsComandaOpen(true);
  };

  const handleOpenReservationDialog = () => {
    setIsComandaOpen(false);
    setIsReservationDialogOpen(true);
  };

  const handleAssignReservation = async (reservation: Reservation) => {
    if (!selectedTable) return;

    try {
      const result = await tablesAPI.assignReservation(selectedTable.id, reservation.id);
      
      toast({
        title: "✅ Reserva asignada",
        description: `Reserva de ${reservation.customer_name} asignada a Mesa ${selectedTable.table_number}. ${result.itemsCount} items agregados.`,
      });

      setIsReservationDialogOpen(false);
      await loadTables();
      
      // Reabrir la mesa para ver la orden
      const order = await tablesAPI.getOrder(selectedTable.id);
      setCurrentOrder(order);
      setIsComandaOpen(true);
      
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudo asignar la reserva",
        variant: "destructive",
      });
    }
  };

  const handleAddItem = async (item: InventoryItem) => {
    if (!selectedTable) return;
    
    const quantity = quantities[item.id] || 1;
    
    try {
      await tablesAPI.addItemToOrder(selectedTable.id, {
        table_number: selectedTable.table_number,
        inventory_item_id: item.id,
        name: item.name,
        quantity: quantity,
        price: Number(item.price),
        category: item.category,
      });
      
      // Recargar orden
      const updatedOrder = await tablesAPI.getOrder(selectedTable.id);
      setCurrentOrder(updatedOrder);
      
      // Recargar inventario
      await loadInventory();
      
      toast({
        title: "✅ Producto agregado",
        description: `${quantity} x ${item.name}`,
      });
      
      setQuantities({ ...quantities, [item.id]: 1 });
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo agregar el producto",
        variant: "destructive",
      });
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    if (!selectedTable) return;
    
    try {
      await tablesAPI.removeItemFromOrder(selectedTable.id, itemId);
      
      // Recargar orden
      const updatedOrder = await tablesAPI.getOrder(selectedTable.id);
      setCurrentOrder(updatedOrder);
      
      // Recargar inventario
      await loadInventory();
      
      toast({
        title: "🗑️ Producto eliminado",
        description: "El producto ha sido eliminado",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo eliminar el producto",
        variant: "destructive",
      });
    }
  };

  const handleMarkReadyToPay = async () => {
    if (!selectedTable || !currentOrder) return;
    
    try {
      await tablesAPI.markReadyToPay(selectedTable.id);
      await loadTables();
      
      toast({
        title: "✅ Mesa marcada",
        description: `Mesa ${selectedTable.table_number} lista para cobrar`,
      });
      
      setIsComandaOpen(false);
      setSelectedTable(null);
      setCurrentOrder(null);
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo marcar la mesa",
        variant: "destructive",
      });
    }
  };

  const handlePayOrder = async () => {
    if (!selectedTable || !currentOrder) return;
    
    // CONFIRMACIÓN DE PAGO
    const confirmMessage = `¿Confirmar cobro de Mesa ${selectedTable.table_number}?\n\nTotal: $${Number(currentOrder.total).toFixed(2)}`;
    
    if (!confirm(confirmMessage)) return;
    
    try {
      await tablesAPI.payOrder(selectedTable.id);
      await loadTables();
      
      toast({
        title: "✅ Pago completado",
        description: `Mesa ${selectedTable.table_number} - Total: $${Number(currentOrder.total).toFixed(2)}`,
      });
      
      setIsComandaOpen(false);
      setSelectedTable(null);
      setCurrentOrder(null);
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo procesar el pago",
        variant: "destructive",
      });
    }
  };

  const handleCancelOrder = async () => {
    if (!selectedTable) return;
    
    if (!confirm("¿Cancelar esta comanda? Los productos volverán al inventario.")) return;
    
    try {
      await tablesAPI.cancelOrder(selectedTable.id);
      await loadTables();
      await loadInventory();
      
      toast({
        title: "❌ Comanda cancelada",
        description: "Los productos han sido devueltos al inventario",
      });
      
      setIsComandaOpen(false);
      setSelectedTable(null);
      setCurrentOrder(null);
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo cancelar la comanda",
        variant: "destructive",
      });
    }
  };

  // FUNCIONES PARA GESTIÓN DE MESAS

  const handleCreateTable = async () => {
    if (!newTableNumber || !newTableCapacity) {
      toast({
        title: "Campos incompletos",
        description: "Por favor completa todos los campos",
        variant: "destructive",
      });
      return;
    }

    const tableNumber = parseInt(newTableNumber);
    const capacity = parseInt(newTableCapacity);

    if (isNaN(tableNumber) || isNaN(capacity) || tableNumber <= 0 || capacity <= 0) {
      toast({
        title: "Valores inválidos",
        description: "Ingresa números válidos mayores a 0",
        variant: "destructive",
      });
      return;
    }

    // Verificar si ya existe una mesa con ese número
    const existingTable = tables.find(t => t.table_number === tableNumber && !t.is_direct_sale);
    if (existingTable) {
      toast({
        title: "Mesa duplicada",
        description: `Ya existe una Mesa ${tableNumber}`,
        variant: "destructive",
      });
      return;
    }

    try {
      await tablesAPI.create({
        table_number: tableNumber,
        capacity: capacity,
        status: 'available',
        is_direct_sale: false,
      });

      toast({
        title: "✅ Mesa creada",
        description: `Mesa ${tableNumber} creada exitosamente`,
      });

      setNewTableNumber("");
      setNewTableCapacity("");
      await loadTables();
    } catch (error) {
      console.error('Error al crear mesa:', error);
      toast({
        title: "Error",
        description: "No se pudo crear la mesa",
        variant: "destructive",
      });
    }
  };

  const handleEditTable = async () => {
    if (!editingTable || !newTableNumber || !newTableCapacity) {
      toast({
        title: "Campos incompletos",
        description: "Por favor completa todos los campos",
        variant: "destructive",
      });
      return;
    }

    const tableNumber = parseInt(newTableNumber);
    const capacity = parseInt(newTableCapacity);

    if (isNaN(tableNumber) || isNaN(capacity) || tableNumber <= 0 || capacity <= 0) {
      toast({
        title: "Valores inválidos",
        description: "Ingresa números válidos mayores a 0",
        variant: "destructive",
      });
      return;
    }

    // Verificar si ya existe otra mesa con ese número
    const existingTable = tables.find(
      t => t.table_number === tableNumber && t.id !== editingTable.id && !t.is_direct_sale
    );
    if (existingTable) {
      toast({
        title: "Mesa duplicada",
        description: `Ya existe una Mesa ${tableNumber}`,
        variant: "destructive",
      });
      return;
    }

    try {
      await tablesAPI.update(editingTable.id, {
        table_number: tableNumber,
        capacity: capacity,
      });

      toast({
        title: "✅ Mesa actualizada",
        description: `Mesa actualizada exitosamente`,
      });

      setIsEditDialogOpen(false);
      setEditingTable(null);
      setNewTableNumber("");
      setNewTableCapacity("");
      await loadTables();
    } catch (error) {
      console.error('Error al actualizar mesa:', error);
      toast({
        title: "Error",
        description: "No se pudo actualizar la mesa",
        variant: "destructive",
      });
    }
  };

  const handleDeleteTable = async (table: Table) => {
    if (table.is_direct_sale) {
      toast({
        title: "No permitido",
        description: "No puedes eliminar la Mesa X",
        variant: "destructive",
      });
      return;
    }

    if (table.status === 'occupied') {
      toast({
        title: "Mesa ocupada",
        description: "No puedes eliminar una mesa con una orden activa",
        variant: "destructive",
      });
      return;
    }

    const confirmed = window.confirm(
      `¿Estás seguro de eliminar la Mesa ${table.table_number}?`
    );

    if (!confirmed) return;

    try {
      await tablesAPI.delete(table.id);
      toast({
        title: "✅ Mesa eliminada",
        description: `Mesa ${table.table_number} eliminada exitosamente`,
      });
      await loadTables();
    } catch (error) {
      console.error('Error al eliminar mesa:', error);
      toast({
        title: "Error",
        description: "No se pudo eliminar la mesa",
        variant: "destructive",
      });
    }
  };

  const openEditDialog = (table: Table) => {
    if (table.is_direct_sale) {
      toast({
        title: "No permitido",
        description: "No puedes editar la Mesa X",
        variant: "destructive",
      });
      return;
    }

    setEditingTable(table);
    setNewTableNumber(table.table_number.toString());
    setNewTableCapacity(table.capacity.toString());
    setIsEditDialogOpen(true);
  };

  const categories = ["Todos", ...Array.from(new Set(inventory.map(item => item.category)))];
  const filteredInventory = selectedCategory === "Todos" 
    ? inventory 
    : inventory.filter(item => item.category === selectedCategory);

  const getStatusConfig = (status: string) => {
    switch (status) {
      case "available":
        return { label: "Libre", className: "bg-success/10 border-success/20", badgeClass: "border-success text-success" };
      case "occupied":
        return { label: "Ocupada", className: "bg-warning/10 border-warning/20", badgeClass: "bg-warning text-warning-foreground" };
      default:
        return { label: "Libre", className: "", badgeClass: "" };
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-screen"><p>Cargando mesas...</p></div>;
  }

  const mesaX = tables.find(t => t.is_direct_sale);
  const regularTables = tables.filter(t => !t.is_direct_sale);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold">🍽️ Mesas</h2>
          <p className="text-muted-foreground">Gestión de mesas del restaurante</p>
        </div>

        {/* Botón Gestionar Mesas */}
        <Dialog open={isManageDialogOpen} onOpenChange={setIsManageDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" size="lg" className="gap-2">
              <Settings className="h-5 w-5" />
              Gestionar Mesas
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[85vh]">
            <DialogHeader>
              <DialogTitle className="text-2xl">Gestión de Mesas</DialogTitle>
              <DialogDescription>
                Crea, edita o elimina mesas del restaurante
              </DialogDescription>
            </DialogHeader>

            {/* Formulario para crear nueva mesa */}
            <div className="border rounded-lg p-4 bg-primary/5">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <Plus className="h-5 w-5" />
                Crear Nueva Mesa
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="table-number">Número de Mesa</Label>
                  <Input
                    id="table-number"
                    type="number"
                    placeholder="Ej: 13"
                    value={newTableNumber}
                    onChange={(e) => setNewTableNumber(e.target.value)}
                    min="1"
                  />
                </div>
                <div>
                  <Label htmlFor="table-capacity">Capacidad (personas)</Label>
                  <Input
                    id="table-capacity"
                    type="number"
                    placeholder="Ej: 4"
                    value={newTableCapacity}
                    onChange={(e) => setNewTableCapacity(e.target.value)}
                    min="1"
                  />
                </div>
              </div>
              <Button 
                className="w-full mt-4 bg-green-600 hover:bg-green-700"
                onClick={handleCreateTable}
              >
                <Plus className="mr-2 h-4 w-4" />
                Crear Mesa
              </Button>
            </div>

            {/* Lista de mesas */}
            <ScrollArea className="h-[400px] pr-4">
              <div className="space-y-2">
                {regularTables.map((table) => (
                  <Card key={table.id} className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div>
                          <h4 className="font-bold text-lg">Mesa {table.table_number}</h4>
                          <p className="text-sm text-muted-foreground">
                            Capacidad: {table.capacity} personas
                          </p>
                        </div>
                        <Badge variant={table.status === 'available' ? 'default' : 'destructive'}>
                          {table.status === 'available' ? '✓ Disponible' : '⚠ Ocupada'}
                        </Badge>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditDialog(table)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleDeleteTable(table)}
                          disabled={table.status === 'occupied'}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}

                {mesaX && (
                  <Card className="p-4 bg-yellow-50 border-2 border-yellow-500">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-bold text-lg">Mesa X (Venta Directa)</h4>
                        <p className="text-sm text-muted-foreground">
                          Mesa especial - No se puede editar o eliminar
                        </p>
                      </div>
                      <Badge className="bg-yellow-600">Especial</Badge>
                    </div>
                  </Card>
                )}
              </div>
            </ScrollArea>
          </DialogContent>
        </Dialog>
      </div>

      {/* Dialog de edición */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Mesa {editingTable?.table_number}</DialogTitle>
            <DialogDescription>
              Modifica los datos de la mesa
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="edit-table-number">Número de Mesa</Label>
              <Input
                id="edit-table-number"
                type="number"
                value={newTableNumber}
                onChange={(e) => setNewTableNumber(e.target.value)}
                min="1"
              />
            </div>
            <div>
              <Label htmlFor="edit-table-capacity">Capacidad (personas)</Label>
              <Input
                id="edit-table-capacity"
                type="number"
                value={newTableCapacity}
                onChange={(e) => setNewTableCapacity(e.target.value)}
                min="1"
              />
            </div>
            <Button 
              className="w-full bg-blue-600 hover:bg-blue-700"
              onClick={handleEditTable}
            >
              Guardar Cambios
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Mesa X */}
      {mesaX && (
        <Card className="border-2 border-primary">
          <CardHeader>
            <CardTitle className="text-2xl">Mesa X - Venta Directa</CardTitle>
          </CardHeader>
          <CardContent>
            <Button onClick={() => openComanda(mesaX)} className="w-full" size="lg">
              Abrir Venta Directa
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Grid de Mesas */}
      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {regularTables.map((table) => {
          const statusConfig = getStatusConfig(table.status);
          
          return (
            <Card 
              key={table.id} 
              className={cn("cursor-pointer hover:shadow-lg border-2", statusConfig.className)}
              onClick={() => openComanda(table)}
            >
              <CardHeader className="pb-2 pt-3 px-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-xl">Mesa {table.table_number}</CardTitle>
                  <Badge className={statusConfig.badgeClass}>{statusConfig.label}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  <Utensils className="inline h-3 w-3 mr-1" />
                  {table.capacity} personas
                </p>
              </CardHeader>
            </Card>
          );
        })}
      </div>

      {/* Dialog Comanda */}
      <Dialog open={isComandaOpen} onOpenChange={setIsComandaOpen}>
        <DialogContent className="max-w-6xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="text-2xl">
              Comanda - Mesa {selectedTable?.table_number}
              {currentOrder?.customer_name && (
                <span className="ml-2 text-blue-600">- {currentOrder.customer_name}</span>
              )}
            </DialogTitle>
          </DialogHeader>

          {/* Banner de Reservas (solo si mesa disponible y no hay orden) */}
          {selectedTable?.status === 'available' && !currentOrder && (
            <Alert className="border-blue-500 bg-blue-50">
              <CalendarCheck className="h-4 w-4" />
              <AlertDescription className="flex items-center justify-between">
                <span>¿Esta mesa es para una reserva?</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleOpenReservationDialog}
                >
                  Ver Reservas Disponibles
                </Button>
              </AlertDescription>
            </Alert>
          )}
          
          <div className="grid md:grid-cols-2 gap-6">
            {/* Panel Izquierdo - Productos */}
            <div className="space-y-4">
              <div>
                <Label>Categorías</Label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {categories.map((category) => (
                    <Button
                      key={category}
                      size="sm"
                      variant={selectedCategory === category ? "default" : "outline"}
                      onClick={() => setSelectedCategory(category)}
                    >
                      {category}
                    </Button>
                  ))}
                </div>
              </div>

              <Separator />

              <ScrollArea className="h-[400px]">
                <div className="space-y-3">
                  {filteredInventory.map((item) => (
                    <Card key={item.id} className="p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <h4 className="font-semibold">{item.name}</h4>
                          <p className="text-sm text-muted-foreground">
                            Stock: {item.quantity} {item.unit}
                          </p>
                          <p className="text-lg font-bold text-primary mt-1">
                            ${Number(item.price).toFixed(2)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex items-center border rounded">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0"
                              onClick={() => {
                                const current = quantities[item.id] || 1;
                                if (current > 1) {
                                  setQuantities({ ...quantities, [item.id]: current - 1 });
                                }
                              }}
                            >
                              <Minus className="h-3 w-3" />
                            </Button>
                            <Input
                              type="number"
                              min="1"
                              value={quantities[item.id] || 1}
                              onChange={(e) => {
                                const value = parseInt(e.target.value) || 1;
                                setQuantities({ ...quantities, [item.id]: Math.max(1, value) });
                              }}
                              className="h-8 w-16 text-center border-0 p-0"
                            />
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0"
                              onClick={() => {
                                const current = quantities[item.id] || 1;
                                setQuantities({ ...quantities, [item.id]: current + 1 });
                              }}
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                          <Button
                            size="sm"
                            onClick={() => handleAddItem(item)}
                            disabled={item.quantity === 0}
                          >
                            <Plus className="h-3 w-3 mr-1" />
                            Agregar
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </ScrollArea>
            </div>

            {/* Panel Derecho - Comanda */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-lg">Comanda Actual</Label>
                {currentOrder?.items && currentOrder.items.length > 0 && (
                  <Badge variant="secondary">{currentOrder.items.length} productos</Badge>
                )}
              </div>

              <Separator />

              <ScrollArea className="h-[300px]">
                {currentOrder?.items && currentOrder.items.length > 0 ? (
                  <div className="space-y-2">
                    {currentOrder.items.map((item) => (
                      <Card key={item.id} className="p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1">
                            <h4 className="font-semibold">{item.name}</h4>
                            <p className="text-sm text-muted-foreground">
                              {item.quantity} x ${Number(item.price).toFixed(2)}
                            </p>
                            <p className="text-lg font-bold text-primary">
                              ${Number(item.total).toFixed(2)}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() => handleRemoveItem(item.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                    <ShoppingCart className="h-12 w-12 mb-2 opacity-50" />
                    <p>No hay productos en la comanda</p>
                  </div>
                )}
              </ScrollArea>

              <Separator />

              {/* Total */}
              <div className="bg-primary/10 p-4 rounded-lg">
                <div className="flex items-center justify-between text-xl font-bold">
                  <span>TOTAL:</span>
                  <span className="text-primary">
                    ${currentOrder ? Number(currentOrder.total).toFixed(2) : "0.00"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={handleCancelOrder}>
              <X className="h-4 w-4 mr-2" />
              Cancelar
            </Button>
            {currentOrder?.status === "ready_to_pay" ? (
              <Button onClick={handlePayOrder}>
                <DollarSign className="h-4 w-4 mr-2" />
                Cobrar Mesa
              </Button>
            ) : (
              <Button 
                onClick={handleMarkReadyToPay}
                disabled={!currentOrder || !currentOrder.items || currentOrder.items.length === 0}
              >
                <Receipt className="h-4 w-4 mr-2" />
                Marcar Por Cobrar
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Seleccionar Reserva */}
      <Dialog open={isReservationDialogOpen} onOpenChange={setIsReservationDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Reservas Disponibles</DialogTitle>
            <DialogDescription>
              Selecciona una reserva pendiente para asignar a Mesa {selectedTable?.table_number}
            </DialogDescription>
          </DialogHeader>

          {availableReservations.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <AlertCircle className="h-16 w-16 mx-auto mb-4 opacity-50" />
              <p className="text-lg">No hay reservas pendientes disponibles</p>
              <p className="text-sm">Solo se muestran reservas sin mesa asignada</p>
            </div>
          ) : (
            <ScrollArea className="h-[400px]">
              <div className="space-y-3">
                {availableReservations.map((reservation) => (
                  <Card 
                    key={reservation.id} 
                    className="p-4 cursor-pointer hover:bg-accent transition-colors"
                    onClick={() => handleAssignReservation(reservation)}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-semibold text-lg">{reservation.customer_name}</h4>
                        <div className="grid grid-cols-2 gap-2 text-sm mt-2">
                          {reservation.party_size && (
                            <div className="flex items-center gap-2">
                              <Users className="h-4 w-4 text-muted-foreground" />
                              <span>{reservation.party_size} personas</span>
                            </div>
                          )}
                          {reservation.phone && (
                            <div className="flex items-center gap-2">
                              <Phone className="h-4 w-4 text-muted-foreground" />
                              <span>{reservation.phone}</span>
                            </div>
                          )}
                        </div>
                        {reservation.notes && (
                          <div className="mt-2 p-2 bg-muted rounded text-xs">
                            <strong>Notas:</strong> {reservation.notes}
                          </div>
                        )}
                      </div>
                      <Button size="sm">
                        Asignar
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setIsReservationDialogOpen(false);
              setIsComandaOpen(true);
            }}>
              Cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TablesViewSimple;