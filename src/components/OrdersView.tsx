import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Clock, CheckCircle2, DollarSign, Package, RotateCcw, ShoppingCart, Filter } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ordersAPI } from "@/lib/api";
import { cn } from "@/lib/utils";

interface OrderItem {
  id: string;
  name: string;
  quantity: number;
  price: number;
  total: number;
  category: string;
  kitchen_status: string;
}

interface Order {
  id: string;
  table_id: string;
  table_number: number;
  status: string;
  total: number;
  created_at: string;
  updated_at: string;
  is_direct_sale: boolean;
  items: OrderItem[];
  dispatchedAt?: string;
}

const OrdersView = () => {
  const { toast } = useToast();
  const [activeOrders, setActiveOrders] = useState<Order[]>([]);
  const [dispatchedOrders, setDispatchedOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>("Todas");

  useEffect(() => {
    loadOrders();
    // Actualizar cada 30 segundos
    const interval = setInterval(loadOrders, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadOrders = async () => {
    try {
      const [active, dispatched] = await Promise.all([
        ordersAPI.getActiveOrders(),
        ordersAPI.getDispatchedOrders(),
      ]);
      setActiveOrders(active);
      setDispatchedOrders(dispatched);
    } catch (error) {
      console.error('Error al cargar pedidos:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDispatchOrder = async (orderId: string, tableNumber: number) => {
    try {
      await ordersAPI.dispatchOrder(orderId);
      await loadOrders();
      toast({
        title: "✅ Pedido despachado",
        description: `Pedido de Mesa ${tableNumber} ha sido despachado`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo despachar el pedido",
        variant: "destructive",
      });
    }
  };

  const handleResumeOrder = async (orderId: string, tableNumber: number) => {
    try {
      await ordersAPI.resumeOrder(orderId);
      await loadOrders();
      toast({
        title: "↩️ Pedido retomado",
        description: `Pedido de Mesa ${tableNumber} volvió a activos`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo retomar el pedido",
        variant: "destructive",
      });
    }
  };

  const formatTime = (date: string) => {
    return new Date(date).toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getTimeElapsed = (date: string) => {
    const minutes = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}min`;
  };

  // Obtener todas las categorías únicas
  const allCategories = ["Todas", ...new Set(
    activeOrders.flatMap(order => order.items.map(item => item.category))
  )];

  // Filtrar órdenes por categoría
  const filteredOrders = selectedCategory === "Todas"
    ? activeOrders
    : activeOrders.filter(order => 
        order.items.some(item => item.category === selectedCategory)
      );

  // Agrupar items por categoría
  const groupItemsByCategory = (items: OrderItem[]) => {
    const grouped: { [key: string]: OrderItem[] } = {};
    items.forEach(item => {
      if (!grouped[item.category]) {
        grouped[item.category] = [];
      }
      grouped[item.category].push(item);
    });
    return grouped;
  };

  const stats = {
    totalOrders: activeOrders.length,
    totalItems: activeOrders.reduce((sum, order) => sum + order.items.length, 0),
    dispatched: dispatchedOrders.length,
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-lg">Cargando pedidos...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-foreground">📋 Pedidos</h2>
          <p className="text-muted-foreground">Gestión de pedidos por mesa</p>
        </div>
      </div>

      {/* Estadísticas */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Pedidos Activos</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-primary">{stats.totalOrders}</div>
          </CardContent>
        </Card>
        <Card className="border-blue-500/20 bg-blue-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">📦 Items Totales</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600">{stats.totalItems}</div>
          </CardContent>
        </Card>
        <Card className="border-green-500/20 bg-green-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">✅ Despachados</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">{stats.dispatched}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filtros por categoría */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filtrar por Categoría
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {allCategories.map((category) => (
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
        </CardContent>
      </Card>

      {/* Pedidos Activos */}
      <div className="space-y-4">
        <h3 className="text-xl font-semibold flex items-center gap-2">
          <ShoppingCart className="h-5 w-5" />
          Pedidos Activos
          {selectedCategory !== "Todas" && (
            <Badge variant="secondary">Filtrado por: {selectedCategory}</Badge>
          )}
        </h3>

        {filteredOrders.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <ShoppingCart className="h-16 w-16 mb-4 opacity-50" />
              <p className="text-lg">No hay pedidos activos</p>
              {selectedCategory !== "Todas" ? (
                <p className="text-sm">No hay pedidos con items de "{selectedCategory}"</p>
              ) : (
                <p className="text-sm">Los pedidos activos aparecerán aquí</p>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredOrders.map((order) => {
              const timeElapsed = Math.floor((Date.now() - new Date(order.created_at).getTime()) / 60000);
              const groupedItems = groupItemsByCategory(order.items);
              
              return (
                <Card 
                  key={order.id} 
                  className="transition-all hover:shadow-lg border-2 border-primary/30"
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-2xl">
                        Mesa {order.is_direct_sale ? "X" : order.table_number}
                      </CardTitle>
                      <Badge 
                        variant={order.status === 'active' ? 'default' : 'secondary'}
                        className="text-base px-3 py-1"
                      >
                        {order.status === 'active' ? '📋 Activo' : '💰 Por Pagar'}
                      </Badge>
                    </div>
                    <CardDescription className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      Hace {timeElapsed} min
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {/* Items agrupados por categoría */}
                    <ScrollArea className="max-h-96">
                      <div className="space-y-3">
                        {Object.entries(groupedItems).map(([category, items]) => (
                          <div key={category}>
                            <h4 className="font-semibold text-sm mb-2 flex items-center gap-2">
                              <Badge variant="outline">{category}</Badge>
                              <span className="text-xs text-muted-foreground">
                                ({items.length} {items.length === 1 ? 'item' : 'items'})
                              </span>
                            </h4>
                            <div className="space-y-2 ml-2">
                              {items.map((item) => (
                                <Card key={item.id} className="p-2 bg-white">
                                  <div className="flex items-center justify-between">
                                    <div>
                                      <p className="font-semibold text-sm">{item.name}</p>
                                      <p className="text-xs text-muted-foreground">
                                        Cantidad: {item.quantity}
                                      </p>
                                    </div>
                                    <div className="text-right">
                                      <p className="font-bold text-primary text-sm">
                                        ${Number(item.total).toFixed(2)}
                                      </p>
                                    </div>
                                  </div>
                                </Card>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>

                    <Separator />

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Total items:</span>
                        <span className="font-semibold">{order.items.length}</span>
                      </div>
                      <div className="flex items-center justify-between bg-primary/10 p-2 rounded">
                        <span className="text-sm font-medium">Total pedido:</span>
                        <span className="font-bold text-primary flex items-center gap-1">
                          <DollarSign className="h-4 w-4" />
                          {Number(order.total).toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <Separator />

                    <Button 
                      className="w-full bg-green-600 hover:bg-green-700"
                      size="lg"
                      onClick={() => handleDispatchOrder(order.id, order.table_number)}
                    >
                      <CheckCircle2 className="mr-2 h-5 w-5" />
                      Despachar Pedido
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Botón flotante para pedidos despachados */}
      <Sheet>
        <SheetTrigger asChild>
          <Button 
            size="lg"
            className="fixed bottom-8 right-8 h-16 w-16 rounded-full shadow-2xl z-50 bg-green-600 hover:bg-green-700"
          >
            <div className="relative">
              <Package className="h-7 w-7" />
              {dispatchedOrders.length > 0 && (
                <Badge 
                  variant="destructive" 
                  className="absolute -top-2 -right-2 h-6 w-6 flex items-center justify-center p-0 text-xs"
                >
                  {dispatchedOrders.length}
                </Badge>
              )}
            </div>
          </Button>
        </SheetTrigger>
        <SheetContent className="w-[400px] sm:w-[600px]">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2 text-2xl">
              <Package className="h-6 w-6 text-green-600" />
              Pedidos Despachados
            </SheetTitle>
            <SheetDescription>
              Pedidos despachados hoy - {dispatchedOrders.length} total
            </SheetDescription>
          </SheetHeader>

          <ScrollArea className="h-[calc(100vh-150px)] mt-6 pr-4">
            {dispatchedOrders.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <Package className="h-16 w-16 mb-4 opacity-50" />
                <p className="text-lg">No hay pedidos despachados</p>
                <p className="text-sm text-center mt-2">
                  Los pedidos despachados aparecerán aquí
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {dispatchedOrders.map((order) => {
                  const groupedItems = groupItemsByCategory(order.items);
                  
                  return (
                    <Card key={order.id} className="border-2 border-green-500/30 bg-green-50/50">
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <div>
                            <CardTitle className="text-xl flex items-center gap-2">
                              Mesa {order.is_direct_sale ? "X" : order.table_number}
                              <Badge className="bg-green-600">Despachado</Badge>
                            </CardTitle>
                            <CardDescription className="mt-1">
                              <div className="flex items-center gap-3 text-sm">
                                <span className="flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {order.dispatchedAt && formatTime(order.dispatchedAt)}
                                </span>
                                <span className="text-muted-foreground">
                                  {order.dispatchedAt && `Hace ${getTimeElapsed(order.dispatchedAt)}`}
                                </span>
                              </div>
                            </CardDescription>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleResumeOrder(order.id, order.table_number)}
                            className="border-blue-600 text-blue-600 hover:bg-blue-50"
                          >
                            <RotateCcw className="h-4 w-4 mr-1" />
                            Retomar
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        {/* Items agrupados por categoría */}
                        <div className="space-y-3">
                          {Object.entries(groupedItems).map(([category, items]) => (
                            <div key={category}>
                              <h4 className="font-semibold text-sm mb-2">
                                <Badge variant="outline">{category}</Badge>
                              </h4>
                              <div className="space-y-2 ml-2">
                                {items.map((item: OrderItem) => (
                                  <div 
                                    key={item.id} 
                                    className="flex items-center justify-between p-2 bg-white rounded border"
                                  >
                                    <div>
                                      <p className="font-semibold text-sm">{item.name}</p>
                                      <p className="text-xs text-muted-foreground">
                                        Cant: {item.quantity}
                                      </p>
                                    </div>
                                    <p className="font-bold text-primary">
                                      ${Number(item.total).toFixed(2)}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>

                        <Separator />

                        <div className="flex items-center justify-between bg-primary/10 p-3 rounded-lg">
                          <span className="font-semibold">Total:</span>
                          <span className="text-xl font-bold text-primary flex items-center gap-1">
                            <DollarSign className="h-5 w-5" />
                            {Number(order.total).toFixed(2)}
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default OrdersView;