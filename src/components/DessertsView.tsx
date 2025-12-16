import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Clock, CheckCircle2, DollarSign, Package, RotateCcw, IceCream } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { dessertsAPI } from "@/lib/api";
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
  sentAt?: string;
}

const DessertsView = () => {
  const { toast } = useToast();
  const [activeOrders, setActiveOrders] = useState<Order[]>([]);
  const [sentOrders, setSentOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOrders();
    // Actualizar cada 30 segundos
    const interval = setInterval(loadOrders, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadOrders = async () => {
    try {
      const [active, sent] = await Promise.all([
        dessertsAPI.getActiveOrders(),
        dessertsAPI.getSentOrders(),
      ]);
      setActiveOrders(active);
      setSentOrders(sent);
    } catch (error) {
      console.error('Error al cargar postres:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsSent = async (orderId: string, tableNumber: number) => {
    try {
      await dessertsAPI.markAsSent(orderId);
      await loadOrders();
      toast({
        title: "✅ Postres enviados",
        description: `Postres de Mesa ${tableNumber} marcados como enviados`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudieron marcar los postres como enviados",
        variant: "destructive",
      });
    }
  };

  const handleResumeOrder = async (orderId: string, tableNumber: number) => {
    try {
      await dessertsAPI.resumeOrder(orderId);
      await loadOrders();
      toast({
        title: "↩️ Postres retomados",
        description: `Postres de Mesa ${tableNumber} volvieron a activos`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudieron retomar los postres",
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

  const getOrderStatus = (order: Order) => {
    const allSent = order.items.every(item => item.kitchen_status === 'ready');
    return allSent ? 'sent' : 'pending';
  };

  const stats = {
    totalOrders: activeOrders.length,
    totalDesserts: activeOrders.reduce((sum, order) => sum + order.items.length, 0),
    pendingOrders: activeOrders.filter(order => getOrderStatus(order) === 'pending').length,
    sentOrders: activeOrders.filter(order => getOrderStatus(order) === 'sent').length,
    historySent: sentOrders.length,
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-lg">Cargando postres...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-foreground">🍰 Postres</h2>
          <p className="text-muted-foreground">Gestión de postres por mesa</p>
        </div>
      </div>

      {/* Estadísticas */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Mesas con Postres</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-primary">{stats.totalOrders}</div>
          </CardContent>
        </Card>
        <Card className="border-blue-500/20 bg-blue-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">🍰 Total Postres</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600">{stats.totalDesserts}</div>
          </CardContent>
        </Card>
        <Card className="border-yellow-500/20 bg-yellow-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">⏳ Pendientes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-yellow-600">{stats.pendingOrders}</div>
          </CardContent>
        </Card>
        <Card className="border-green-500/20 bg-green-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">✅ Enviados</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">{stats.sentOrders}</div>
          </CardContent>
        </Card>
      </div>

      {/* Postres Activos */}
      <div className="space-y-4">
        <h3 className="text-xl font-semibold flex items-center gap-2">
          <IceCream className="h-5 w-5" />
          Postres Activos
        </h3>

        {activeOrders.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <IceCream className="h-16 w-16 mb-4 opacity-50" />
              <p className="text-lg">No hay postres activos</p>
              <p className="text-sm">Los pedidos de postres aparecerán aquí</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {activeOrders.map((order) => {
              const timeElapsed = Math.floor((Date.now() - new Date(order.created_at).getTime()) / 60000);
              const orderStatus = getOrderStatus(order);
              
              return (
                <Card 
                  key={order.id} 
                  className={cn(
                    "transition-all hover:shadow-lg border-2",
                    orderStatus === 'sent' && "border-green-500/50 bg-green-50",
                    orderStatus === 'pending' && "border-yellow-500/50 bg-yellow-50"
                  )}
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-2xl">
                        Mesa {order.is_direct_sale ? "X" : order.table_number}
                      </CardTitle>
                      <Badge 
                        className={cn(
                          "text-base px-3 py-1",
                          orderStatus === 'sent' && "bg-green-500 text-white",
                          orderStatus === 'pending' && "bg-yellow-500 text-white"
                        )}
                      >
                        {orderStatus === 'pending' && "⏳ Pendiente"}
                        {orderStatus === 'sent' && "✅ Enviado"}
                      </Badge>
                    </div>
                    <CardDescription className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      Hace {timeElapsed} min
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div>
                      <p className="text-sm font-medium mb-2">Postres:</p>
                      <ScrollArea className="max-h-48">
                        <div className="space-y-2">
                          {order.items.map((item) => (
                            <Card key={item.id} className="p-2 bg-white">
                              <div className="flex items-center justify-between">
                                <div className="flex-1">
                                  <h4 className="font-semibold">{item.name}</h4>
                                  <p className="text-sm text-muted-foreground">
                                    Cantidad: {item.quantity}
                                  </p>
                                </div>
                                <div className="text-right">
                                  <p className="font-bold text-primary">${Number(item.total).toFixed(2)}</p>
                                  {item.kitchen_status === 'ready' && (
                                    <Badge className="bg-green-500 text-white text-xs mt-1">
                                      Enviado
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            </Card>
                          ))}
                        </div>
                      </ScrollArea>
                    </div>

                    <Separator />

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Total postres:</span>
                        <span className="font-semibold">{order.items.length}</span>
                      </div>
                      <div className="flex items-center justify-between bg-primary/10 p-2 rounded">
                        <span className="text-sm font-medium">Total:</span>
                        <span className="font-bold text-primary flex items-center gap-1">
                          <DollarSign className="h-4 w-4" />
                          {Number(order.items.reduce((sum, item) => sum + Number(item.total), 0)).toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <Separator />

                    {orderStatus === 'pending' && (
                      <Button 
                        className="w-full bg-green-600 hover:bg-green-700"
                        size="lg"
                        onClick={() => handleMarkAsSent(order.id, order.table_number)}
                      >
                        <CheckCircle2 className="mr-2 h-5 w-5" />
                        Marcar como Enviado
                      </Button>
                    )}

                    {orderStatus === 'sent' && (
                      <div className="bg-green-100 border border-green-500 rounded-lg p-3 text-center">
                        <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-green-600" />
                        <p className="text-sm font-semibold text-green-800">
                          Postres enviados
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Botón flotante para postres enviados */}
      <Sheet>
        <SheetTrigger asChild>
          <Button 
            size="lg"
            className="fixed bottom-8 right-8 h-16 w-16 rounded-full shadow-2xl z-50 bg-green-600 hover:bg-green-700"
          >
            <div className="relative">
              <Package className="h-7 w-7" />
              {sentOrders.length > 0 && (
                <Badge 
                  variant="destructive" 
                  className="absolute -top-2 -right-2 h-6 w-6 flex items-center justify-center p-0 text-xs"
                >
                  {sentOrders.length}
                </Badge>
              )}
            </div>
          </Button>
        </SheetTrigger>
        <SheetContent className="w-[400px] sm:w-[600px]">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2 text-2xl">
              <Package className="h-6 w-6 text-green-600" />
              Postres Enviados
            </SheetTitle>
            <SheetDescription>
              Postres enviados hoy - {sentOrders.length} total
            </SheetDescription>
          </SheetHeader>

          <ScrollArea className="h-[calc(100vh-150px)] mt-6 pr-4">
            {sentOrders.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <Package className="h-16 w-16 mb-4 opacity-50" />
                <p className="text-lg">No hay postres enviados</p>
                <p className="text-sm text-center mt-2">
                  Los postres enviados aparecerán aquí
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {sentOrders.map((order) => {
                  return (
                    <Card key={order.id} className="border-2 border-green-500/30 bg-green-50/50">
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <div>
                            <CardTitle className="text-xl flex items-center gap-2">
                              Mesa {order.is_direct_sale ? "X" : order.table_number}
                              <Badge className="bg-green-600">Enviado</Badge>
                            </CardTitle>
                            <CardDescription className="mt-1">
                              <div className="flex items-center gap-3 text-sm">
                                <span className="flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {order.sentAt && formatTime(order.sentAt)}
                                </span>
                                <span className="text-muted-foreground">
                                  {order.sentAt && `Hace ${getTimeElapsed(order.sentAt)}`}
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
                        <div>
                          <p className="text-sm font-medium mb-2">Postres:</p>
                          <div className="space-y-2">
                            {order.items.map((item: OrderItem) => (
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
                                <p className="font-bold text-primary">${Number(item.total).toFixed(2)}</p>
                              </div>
                            ))}
                          </div>
                        </div>

                        <Separator />

                        <div className="flex items-center justify-between bg-primary/10 p-3 rounded-lg">
                          <span className="font-semibold">Total:</span>
                          <span className="text-xl font-bold text-primary flex items-center gap-1">
                            <DollarSign className="h-5 w-5" />
                            {Number(order.items.reduce((sum, item) => sum + Number(item.total), 0)).toFixed(2)}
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

export default DessertsView;