import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { 
  CalendarDays, Users, Phone, Edit, Trash2, 
  Check, X, Plus, AlertCircle, ListFilter, ShoppingCart, Minus
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { reservationsAPI, tablesAPI, inventoryAPI } from "@/lib/api";
import { format } from "date-fns";
import { es } from "date-fns/locale";

interface ReservationItem {
  id: string;
  reservation_id: string;
  inventory_id: string;
  product_name: string;
  quantity: number;
  price: number;
  total: number;
}

interface Reservation {
  id: string;
  customer_name: string;
  phone?: string;
  party_size?: number;
  reservation_date: string;
  table_id?: string;
  table_number?: number;
  notes?: string;
  status: string;
  created_at: string;
  updated_at: string;
  items?: ReservationItem[];
}

interface Table {
  id: string;
  table_number: number;
  capacity: number;
  status: string;
  is_direct_sale: boolean;
}

interface InventoryItem {
  id: string;
  name: string;
  category: string;
  price: number;
  quantity: number;
  unit: string;
}

interface Stats {
  pending: number;
  completed: number;
  cancelled: number;
  today: number;
}

interface TempItem {
  inventory_id: string;
  product_name: string;
  quantity: number;
  price: number;
  total: number;
}

const ReservationsView = () => {
  const { toast } = useToast();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [stats, setStats] = useState<Stats>({ pending: 0, completed: 0, cancelled: 0, today: 0 });
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  
  // Dialog states
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isAddItemsDialogOpen, setIsAddItemsDialogOpen] = useState(false);
  const [editingReservation, setEditingReservation] = useState<Reservation | null>(null);
  const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null);
  
  // Form states
  const [formData, setFormData] = useState({
    customer_name: "",
    phone: "",
    party_size: "",
    reservation_date: format(new Date(), "yyyy-MM-dd"),
    table_id: "",
    notes: "",
  });

  // Panel de items (estilo cocina)
  const [selectedCategory, setSelectedCategory] = useState<string>("Todos");
  const [tempItems, setTempItems] = useState<TempItem[]>([]);
  const [quantities, setQuantities] = useState<{ [key: string]: number }>({});

  // Categorías únicas del inventario
  const categories = ["Todos", ...new Set(inventory.map(item => item.category))];

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [reservationsData, tablesData, statsData, inventoryData] = await Promise.all([
        reservationsAPI.getAll(),
        tablesAPI.getAll(),
        reservationsAPI.getStats(),
        inventoryAPI.getAll(),
      ]);
      
      // Cargar items de cada reserva
      const reservationsWithItems = await Promise.all(
        reservationsData.map(async (reservation: Reservation) => {
          try {
            const items = await reservationsAPI.getItems(reservation.id);
            return { ...reservation, items };
          } catch {
            return { ...reservation, items: [] };
          }
        })
      );
      
      setReservations(reservationsWithItems);
      setTables(tablesData.filter((t: Table) => !t.is_direct_sale));
      setStats(statsData);
      setInventory(inventoryData);
    } catch (error) {
      console.error('Error al cargar datos:', error);
      toast({
        title: "Error",
        description: "No se pudieron cargar las reservas",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateReservation = async () => {
    if (!formData.customer_name || !formData.reservation_date) {
      toast({
        title: "Campos incompletos",
        description: "Nombre y fecha son obligatorios",
        variant: "destructive",
      });
      return;
    }

    try {
      await reservationsAPI.create({
        customer_name: formData.customer_name,
        phone: formData.phone || null,
        party_size: formData.party_size ? parseInt(formData.party_size) : null,
        reservation_date: formData.reservation_date,
        table_id: (formData.table_id && formData.table_id !== 'none') ? formData.table_id : null,
        notes: formData.notes || null,
      });

      toast({
        title: "✅ Reserva creada",
        description: "La reserva ha sido creada exitosamente",
      });

      setIsCreateDialogOpen(false);
      resetForm();
      await loadData();
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo crear la reserva",
        variant: "destructive",
      });
    }
  };

  const handleUpdateReservation = async () => {
    if (!editingReservation || !formData.customer_name || !formData.reservation_date) {
      toast({
        title: "Campos incompletos",
        description: "Nombre y fecha son obligatorios",
        variant: "destructive",
      });
      return;
    }

    try {
      await reservationsAPI.update(editingReservation.id, {
        customer_name: formData.customer_name,
        phone: formData.phone || null,
        party_size: formData.party_size ? parseInt(formData.party_size) : null,
        reservation_date: formData.reservation_date,
        table_id: (formData.table_id && formData.table_id !== 'none') ? formData.table_id : null,
        notes: formData.notes || null,
        status: editingReservation.status,
      });

      toast({
        title: "✅ Reserva actualizada",
        description: "La reserva ha sido actualizada exitosamente",
      });

      setIsEditDialogOpen(false);
      setEditingReservation(null);
      resetForm();
      await loadData();
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo actualizar la reserva",
        variant: "destructive",
      });
    }
  };

  const handleDeleteReservation = async (id: string) => {
    if (!confirm("¿Estás seguro de eliminar esta reserva? El stock de los items se devolverá")) return;

    try {
      await reservationsAPI.delete(id);
      toast({
        title: "✅ Reserva eliminada",
        description: "La reserva ha sido eliminada y el stock devuelto",
      });
      await loadData();
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo eliminar la reserva",
        variant: "destructive",
      });
    }
  };

  const handleCompleteReservation = async (id: string) => {
    try {
      await reservationsAPI.complete(id);
      toast({
        title: "✅ Reserva completada",
        description: "El cliente ha llegado",
      });
      await loadData();
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo completar la reserva",
        variant: "destructive",
      });
    }
  };

  const handleCancelReservation = async (id: string) => {
    if (!confirm("¿Cancelar esta reserva? Todos los items se devolverán al inventario")) return;

    try {
      await reservationsAPI.cancel(id);
      toast({
        title: "❌ Reserva cancelada",
        description: "La reserva ha sido cancelada y el stock devuelto",
      });
      await loadData();
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo cancelar la reserva",
        variant: "destructive",
      });
    }
  };

  const openEditDialog = (reservation: Reservation) => {
    setEditingReservation(reservation);
    setFormData({
      customer_name: reservation.customer_name,
      phone: reservation.phone || "",
      party_size: reservation.party_size?.toString() || "",
      reservation_date: reservation.reservation_date,
      table_id: reservation.table_id || "",
      notes: reservation.notes || "",
    });
    setIsEditDialogOpen(true);
  };

  const openAddItemsDialog = (reservation: Reservation) => {
    setSelectedReservation(reservation);
    setTempItems([]);
    setQuantities({});
    setSelectedCategory("Todos");
    setIsAddItemsDialogOpen(true);
  };

  const handleAddToTemp = (product: InventoryItem) => {
    const qty = quantities[product.id] || 1;
    
    if (product.quantity < qty) {
      toast({
        title: "❌ Stock insuficiente",
        description: `Solo quedan ${product.quantity} unidades`,
        variant: "destructive",
      });
      return;
    }

    const existingIndex = tempItems.findIndex(item => item.inventory_id === product.id);
    
    if (existingIndex >= 0) {
      const updated = [...tempItems];
      updated[existingIndex].quantity += qty;
      updated[existingIndex].total = updated[existingIndex].quantity * updated[existingIndex].price;
      setTempItems(updated);
    } else {
      setTempItems([...tempItems, {
        inventory_id: product.id,
        product_name: product.name,
        quantity: qty,
        price: product.price,
        total: qty * product.price
      }]);
    }
    
    setQuantities({ ...quantities, [product.id]: 1 });
  };

  const handleRemoveFromTemp = (inventory_id: string) => {
    setTempItems(tempItems.filter(item => item.inventory_id !== inventory_id));
  };

  const handleSaveItems = async () => {
    if (!selectedReservation || tempItems.length === 0) {
      toast({
        title: "No hay items",
        description: "Agrega al menos un item",
        variant: "destructive",
      });
      return;
    }

    try {
      for (const item of tempItems) {
        await reservationsAPI.addItem(selectedReservation.id, {
          inventory_id: item.inventory_id,
          product_name: item.product_name,
          quantity: item.quantity,
          price: item.price,
        });
      }

      toast({
        title: "✅ Items agregados",
        description: `${tempItems.length} items agregados exitosamente`,
      });

      setIsAddItemsDialogOpen(false);
      setTempItems([]);
      setQuantities({});
      await loadData();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudieron agregar los items",
        variant: "destructive",
      });
    }
  };

  const handleDeleteItem = async (reservationId: string, itemId: string) => {
    if (!confirm("¿Eliminar este item? El stock se devolverá al inventario")) return;

    try {
      await reservationsAPI.deleteItem(reservationId, itemId);
      toast({
        title: "✅ Item eliminado",
        description: "El item ha sido eliminado y el stock devuelto",
      });
      await loadData();
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo eliminar el item",
        variant: "destructive",
      });
    }
  };

  const resetForm = () => {
    setFormData({
      customer_name: "",
      phone: "",
      party_size: "",
      reservation_date: format(new Date(), "yyyy-MM-dd"),
      table_id: "",
      notes: "",
    });
  };

  const getStatusConfig = (status: string) => {
    switch (status) {
      case "pending":
        return { label: "Pendiente", className: "bg-yellow-500", icon: CalendarDays };
      case "completed":
        return { label: "Completada", className: "bg-green-500", icon: Check };
      case "cancelled":
        return { label: "Cancelada", className: "bg-red-500", icon: X };
      default:
        return { label: status, className: "bg-gray-500", icon: CalendarDays };
    }
  };

  const getDateLabel = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return format(date, "dd 'de' MMMM yyyy", { locale: es });
    } catch {
      return dateStr;
    }
  };

  // Filtrar productos por categoría
  const filteredProducts = selectedCategory === "Todos" 
    ? inventory 
    : inventory.filter(item => item.category === selectedCategory);

  // Filtrar reservas
  const filteredReservations = reservations.filter(r => {
    if (filterStatus !== "all" && r.status !== filterStatus) return false;
    return true;
  });

  // Reservas de hoy
  const today = new Date().toISOString().split('T')[0];
  const todayReservations = filteredReservations.filter(r => {
    return r.reservation_date.startsWith(today);
  });

  // Total de items temporales
  const tempTotal = tempItems.reduce((sum, item) => sum + item.total, 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-lg">Cargando reservas...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-foreground">📅 Reservas</h2>
          <p className="text-muted-foreground">Gestión de reservas de mesas</p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)} size="lg" className="gap-2">
          <Plus className="h-5 w-5" />
          Nueva Reserva
        </Button>
      </div>

      {/* Estadísticas */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="border-yellow-500/20 bg-yellow-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">⏳ Pendientes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-yellow-600">{stats.pending}</div>
          </CardContent>
        </Card>
        <Card className="border-blue-500/20 bg-blue-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">📅 Hoy</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600">{stats.today}</div>
          </CardContent>
        </Card>
        <Card className="border-green-500/20 bg-green-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">✅ Completadas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">{stats.completed}</div>
          </CardContent>
        </Card>
        <Card className="border-red-500/20 bg-red-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">❌ Canceladas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-red-600">{stats.cancelled}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filtros */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <ListFilter className="h-5 w-5" />
            Filtrar por Estado
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <Button
              variant={filterStatus === "all" ? "default" : "outline"}
              onClick={() => setFilterStatus("all")}
            >
              Todas ({reservations.length})
            </Button>
            <Button
              variant={filterStatus === "pending" ? "default" : "outline"}
              onClick={() => setFilterStatus("pending")}
            >
              Pendientes ({stats.pending})
            </Button>
            <Button
              variant={filterStatus === "completed" ? "default" : "outline"}
              onClick={() => setFilterStatus("completed")}
            >
              Completadas ({stats.completed})
            </Button>
            <Button
              variant={filterStatus === "cancelled" ? "default" : "outline"}
              onClick={() => setFilterStatus("cancelled")}
            >
              Canceladas ({stats.cancelled})
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Alertas de reservas de hoy */}
      {todayReservations.length > 0 && (
        <Card className="border-blue-500 bg-blue-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-blue-800">
              <AlertCircle className="h-5 w-5" />
              Reservas de Hoy - {todayReservations.length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
              {todayReservations.slice(0, 6).map((reservation) => (
                <div key={reservation.id} className="p-3 bg-white rounded-lg border border-blue-200">
                  <p className="font-semibold">{reservation.customer_name}</p>
                  <p className="text-sm text-muted-foreground">
                    {reservation.party_size && `${reservation.party_size} personas`}
                    {reservation.table_number && ` • Mesa ${reservation.table_number}`}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Lista de Reservas */}
      <Card>
        <CardHeader>
          <CardTitle>Todas las Reservas</CardTitle>
          <CardDescription>
            {filteredReservations.length} reserva(s)
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredReservations.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <CalendarDays className="h-16 w-16 mx-auto mb-4 opacity-50" />
              <p className="text-lg">No hay reservas</p>
            </div>
          ) : (
            <ScrollArea className="h-[600px]">
              <div className="space-y-4">
                {filteredReservations.map((reservation) => {
                  const statusConfig = getStatusConfig(reservation.status);
                  const StatusIcon = statusConfig.icon;
                  const itemsTotal = reservation.items?.reduce((sum, item) => sum + Number(item.total), 0) || 0;
                  
                  return (
                    <Card key={reservation.id} className="p-4 border-2">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h4 className="font-semibold text-xl">{reservation.customer_name}</h4>
                            <Badge className={statusConfig.className}>
                              <StatusIcon className="h-3 w-3 mr-1" />
                              {statusConfig.label}
                            </Badge>
                          </div>
                          
                          <div className="grid grid-cols-2 gap-2 text-sm">
                            <div className="flex items-center gap-2">
                              <CalendarDays className="h-4 w-4 text-muted-foreground" />
                              <span>{getDateLabel(reservation.reservation_date)}</span>
                            </div>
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
                            {reservation.table_number && (
                              <div className="flex items-center gap-2">
                                <span className="text-muted-foreground">Mesa:</span>
                                <Badge variant="outline">Mesa {reservation.table_number}</Badge>
                              </div>
                            )}
                          </div>
                          
                          {reservation.notes && (
                            <div className="mt-2 p-2 bg-muted rounded text-sm">
                              <strong>Notas:</strong> {reservation.notes}
                            </div>
                          )}
                        </div>
                        
                        <div className="flex gap-1 ml-4">
                          {reservation.status === 'pending' && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleCompleteReservation(reservation.id)}
                                title="Completar"
                              >
                                <Check className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openEditDialog(reservation)}
                                title="Editar"
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleCancelReservation(reservation.id)}
                                title="Cancelar"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteReservation(reservation.id)}
                            title="Eliminar"
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>

                      <Separator className="my-3" />

                      {/* Items de la reserva */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h5 className="font-semibold text-sm flex items-center gap-2">
                            <ShoppingCart className="h-4 w-4" />
                            Items ({reservation.items?.length || 0})
                          </h5>
                          {reservation.status === 'pending' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openAddItemsDialog(reservation)}
                            >
                              <Plus className="h-4 w-4 mr-1" />
                              Agregar Items
                            </Button>
                          )}
                        </div>

                        {reservation.items && reservation.items.length > 0 ? (
                          <div className="space-y-2">
                            {reservation.items.map((item) => (
                              <div key={item.id} className="flex items-center justify-between p-2 bg-muted rounded">
                                <div className="flex-1">
                                  <p className="font-medium text-sm">{item.product_name}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {item.quantity} x ${Number(item.price).toFixed(2)}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-primary">
                                    ${Number(item.total).toFixed(2)}
                                  </span>
                                  {reservation.status === 'pending' && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => handleDeleteItem(reservation.id, item.id)}
                                    >
                                      <Trash2 className="h-3 w-3 text-destructive" />
                                    </Button>
                                  )}
                                </div>
                              </div>
                            ))}
                            <div className="flex justify-between items-center p-2 bg-primary/10 rounded font-bold">
                              <span>Total Items:</span>
                              <span className="text-primary">${itemsTotal.toFixed(2)}</span>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground text-center py-2">
                            No hay items agregados
                          </p>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Dialog Crear Reserva */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nueva Reserva</DialogTitle>
            <DialogDescription>Crea una nueva reserva de mesa</DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label htmlFor="customer_name">Nombre del Cliente *</Label>
              <Input
                id="customer_name"
                value={formData.customer_name}
                onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
                placeholder="Nombre completo"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="phone">Teléfono</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="Opcional"
                />
              </div>
              <div>
                <Label htmlFor="party_size">Personas</Label>
                <Input
                  id="party_size"
                  type="number"
                  value={formData.party_size}
                  onChange={(e) => setFormData({ ...formData, party_size: e.target.value })}
                  placeholder="Opcional"
                  min="1"
                />
              </div>
            </div>
            
            <div>
              <Label htmlFor="reservation_date">Fecha *</Label>
              <Input
                id="reservation_date"
                type="date"
                value={formData.reservation_date}
                onChange={(e) => setFormData({ ...formData, reservation_date: e.target.value })}
              />
            </div>
            
            <div>
              <Label htmlFor="table_id">Mesa (Opcional)</Label>
              <Select 
                value={formData.table_id || undefined} 
                onValueChange={(value) => setFormData({ ...formData, table_id: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar mesa" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin asignar</SelectItem>
                  {tables.map((table) => (
                    <SelectItem key={table.id} value={table.id}>
                      Mesa {table.table_number} ({table.capacity} personas)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <Label htmlFor="notes">Notas</Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Comentarios especiales, alergias, etc."
                rows={3}
              />
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleCreateReservation}>
              Crear Reserva
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Editar Reserva */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Editar Reserva</DialogTitle>
            <DialogDescription>Modifica los datos de la reserva</DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label htmlFor="edit_customer_name">Nombre del Cliente *</Label>
              <Input
                id="edit_customer_name"
                value={formData.customer_name}
                onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit_phone">Teléfono</Label>
                <Input
                  id="edit_phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="edit_party_size">Personas</Label>
                <Input
                  id="edit_party_size"
                  type="number"
                  value={formData.party_size}
                  onChange={(e) => setFormData({ ...formData, party_size: e.target.value })}
                  min="1"
                />
              </div>
            </div>
            
            <div>
              <Label htmlFor="edit_reservation_date">Fecha *</Label>
              <Input
                id="edit_reservation_date"
                type="date"
                value={formData.reservation_date}
                onChange={(e) => setFormData({ ...formData, reservation_date: e.target.value })}
              />
            </div>
            
            <div>
              <Label htmlFor="edit_table_id">Mesa</Label>
              <Select 
                value={formData.table_id || undefined} 
                onValueChange={(value) => setFormData({ ...formData, table_id: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar mesa" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin asignar</SelectItem>
                  {tables.map((table) => (
                    <SelectItem key={table.id} value={table.id}>
                      Mesa {table.table_number} ({table.capacity} personas)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <Label htmlFor="edit_notes">Notas</Label>
              <Textarea
                id="edit_notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={3}
              />
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleUpdateReservation}>
              Guardar Cambios
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Agregar Items (Estilo Panel Cocina) */}
      <Dialog open={isAddItemsDialogOpen} onOpenChange={setIsAddItemsDialogOpen}>
        <DialogContent className="max-w-5xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>Items de Reserva - {selectedReservation?.customer_name}</DialogTitle>
            <DialogDescription>
              {selectedReservation?.party_size && `${selectedReservation.party_size} personas`}
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid grid-cols-3 gap-6">
            {/* Panel izquierdo - Productos */}
            <div className="col-span-2 space-y-4">
              {/* Categorías */}
              <div className="flex flex-wrap gap-2">
                {categories.map((category) => (
                  <Button
                    key={category}
                    variant={selectedCategory === category ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedCategory(category)}
                  >
                    {category}
                  </Button>
                ))}
              </div>

              {/* Lista de productos */}
              <ScrollArea className="h-[500px]">
                <div className="space-y-2">
                  {filteredProducts.map((product) => (
                    <Card key={product.id} className="p-3">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <h4 className="font-semibold">{product.name}</h4>
                          <p className="text-sm text-muted-foreground">
                            Stock: {product.quantity} {product.unit}
                          </p>
                          <p className="text-lg font-bold text-primary">
                            ${Number(product.price).toFixed(2)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setQuantities({ 
                              ...quantities, 
                              [product.id]: Math.max(1, (quantities[product.id] || 1) - 1) 
                            })}
                          >
                            <Minus className="h-4 w-4" />
                          </Button>
                          <Input
                            type="number"
                            min="1"
                            value={quantities[product.id] || 1}
                            onChange={(e) => setQuantities({ 
                              ...quantities, 
                              [product.id]: parseInt(e.target.value) || 1 
                            })}
                            className="w-16 text-center"
                          />
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setQuantities({ 
                              ...quantities, 
                              [product.id]: (quantities[product.id] || 1) + 1 
                            })}
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                          <Button
                            onClick={() => handleAddToTemp(product)}
                            size="sm"
                          >
                            Agregar
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </ScrollArea>
            </div>

            {/* Panel derecho - Items agregados */}
            <div className="space-y-4">
              <div>
                <h4 className="font-semibold mb-2">Items de la Reserva</h4>
                <p className="text-sm text-muted-foreground">
                  {tempItems.length} producto(s)
                </p>
              </div>

              <ScrollArea className="h-[400px]">
                <div className="space-y-2">
                  {tempItems.map((item) => (
                    <Card key={item.inventory_id} className="p-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h5 className="font-medium text-sm">{item.product_name}</h5>
                          <p className="text-xs text-muted-foreground">
                            {item.quantity} x ${Number(item.price).toFixed(2)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-primary">
                            ${Number(item.total).toFixed(2)}
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveFromTemp(item.inventory_id)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </ScrollArea>

              <Separator />

              <div className="p-3 bg-primary/10 rounded">
                <div className="flex justify-between items-center font-bold text-lg">
                  <span>TOTAL:</span>
                  <span className="text-primary">${tempTotal.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddItemsDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSaveItems} disabled={tempItems.length === 0}>
              Guardar Items
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ReservationsView;