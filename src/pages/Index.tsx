import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { ChefHat, ClipboardList, Utensils, Package, CalendarDays, BarChart3, IceCream, LogOut, User } from "lucide-react";
import KitchenViewSimple from "@/components/KitchenViewSimple";
import OrdersView from "@/components/OrdersView";
import DessertsView from "@/components/DessertsView";
import TablesViewSimple from "@/components/TablesViewSimple";
import InventoryView from "@/components/InventoryView";
import ReservationsView from "@/components/ReservationsView";
import ReportsView from "@/components/ReportsView";
import Login from "@/components/Login";
import { useAuth } from "@/contexts/AuthContext";

const Index = () => {
  const { user, logout, isAuthenticated, hasAccess } = useAuth();
  const [activeTab, setActiveTab] = useState("kitchen");

  // Si no está autenticado, mostrar login
  if (!isAuthenticated) {
    return <Login />;
  }

  const handleLogout = () => {
    if (confirm("¿Cerrar sesión?")) {
      logout();
    }
  };

  // Definir pestañas con permisos
  const tabs = [
    { id: "kitchen", label: "Cocina", icon: ChefHat, component: KitchenViewSimple },
    { id: "orders", label: "Pedidos", icon: ClipboardList, component: OrdersView },
    { id: "desserts", label: "Postres", icon: IceCream, component: DessertsView },
    { id: "tables", label: "Mesas", icon: Utensils, component: TablesViewSimple },
    { id: "inventory", label: "Inventario", icon: Package, component: InventoryView },
    { id: "reservations", label: "Reservas", icon: CalendarDays, component: ReservationsView },
    { id: "reports", label: "Reportes", icon: BarChart3, component: ReportsView },
  ];

  // Mapeo de IDs a nombres para verificación de acceso
  const tabAccessMap: { [key: string]: string } = {
    kitchen: 'cocina',
    orders: 'pedidos',
    desserts: 'postres',
    tables: 'mesas',
    inventory: 'inventario',
    reservations: 'reservas',
    reports: 'reportes',
  };

  // Filtrar pestañas según rol
  const availableTabs = tabs.filter(tab => hasAccess(tabAccessMap[tab.id]));

  // Si el usuario no tiene acceso a la pestaña activa, cambiar a la primera disponible
  if (!hasAccess(tabAccessMap[activeTab]) && availableTabs.length > 0) {
    setActiveTab(availableTabs[0].id);
  }

  const getRoleBadge = (role: string) => {
    const badges = {
      admin: { label: "Administrador", className: "bg-purple-600" },
      mesero: { label: "Mesero", className: "bg-blue-600" },
      chef: { label: "Chef", className: "bg-orange-600" },
    };
    return badges[role as keyof typeof badges] || badges.admin;
  };

  const roleBadge = getRoleBadge(user?.role || 'admin');

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card shadow-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white">
                <img src="/src/assets/quinta-estacion-logo.png.png" alt="Quinta Estación" className="h-12 w-12 object-contain" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-foreground">Quinta Estación</h1>
                <p className="text-sm text-muted-foreground">Sistema de Gestión de Restaurante</p>
              </div>
            </div>

            {/* Info de usuario y logout */}
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-muted-foreground" />
                <div className="text-sm">
                  <p className="font-semibold">{user?.full_name}</p>
                  <p className={`text-xs text-white px-2 py-0.5 rounded ${roleBadge.className}`}>
                    {roleBadge.label}
                  </p>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                <LogOut className="h-4 w-4 mr-2" />
                Salir
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full max-w-6xl grid-cols-7 mb-6">
            {availableTabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <TabsTrigger key={tab.id} value={tab.id} className="flex items-center gap-2">
                  <Icon className="h-4 w-4" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>

          {availableTabs.map((tab) => (
            <TabsContent key={tab.id} value={tab.id} className="mt-0">
              <tab.component />
            </TabsContent>
          ))}
        </Tabs>
      </main>
    </div>
  );
};

export default Index;