import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { 
  BarChart3, FileSpreadsheet, FileText, 
  TrendingUp, ShoppingCart, DollarSign, Package,
  Calendar as CalendarIcon
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { reportsAPI } from "@/lib/api";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

interface SalesData {
  date: string;
  total_orders: number;
  total_sales: string;
  tables_served: number;
}

interface ProductData {
  name: string;
  category: string;
  total_quantity: number;
  total_sales: string;
  times_ordered: number;
}

interface CategoryData {
  category: string;
  total_quantity: number;
  total_sales: string;
  total_orders: number;
}

interface TableData {
  table_number: number;
  is_direct_sale: boolean;
  total_orders: number;
  total_sales: string;
  average_sale: string;
  products: Array<{
    name: string;
    category: string;
    total_quantity: number;
    total_sales: string;
  }>;
}

interface SummaryData {
  total_orders: number;
  total_sales: string;
  average_sale: string;
  total_items: number;
}

interface OrderHistory {
  id: string;
  table_number: number;
  is_direct_sale: boolean;
  total: string;
  created_at: string;
  updated_at: string;
  items: Array<{
    name: string;
    category: string;
    quantity: number;
    price: string;
    total: string;
  }>;
}

const ReportsView = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState<"today" | "week" | "month" | "custom">("today");
  const [customStartDate, setCustomStartDate] = useState<Date>();
  const [customEndDate, setCustomEndDate] = useState<Date>();
  
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [salesData, setSalesData] = useState<SalesData[]>([]);
  const [topProducts, setTopProducts] = useState<ProductData[]>([]);
  const [categoryData, setCategoryData] = useState<CategoryData[]>([]);
  const [tableData, setTableData] = useState<TableData[]>([]);
  const [ordersHistory, setOrdersHistory] = useState<OrderHistory[]>([]);

  useEffect(() => {
    loadReports();
  }, [dateRange, customStartDate, customEndDate]);

  const getDateRange = () => {
    const now = new Date();
    let startDate: Date;
    let endDate: Date = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

    switch (dateRange) {
      case "today":
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
        break;
      case "week":
        startDate = new Date(now);
        startDate.setDate(now.getDate() - 7);
        startDate.setHours(0, 0, 0, 0);
        break;
      case "month":
        startDate = new Date(now);
        startDate.setDate(now.getDate() - 30);
        startDate.setHours(0, 0, 0, 0);
        break;
      case "custom":
        if (!customStartDate || !customEndDate) return null;
        startDate = new Date(customStartDate);
        startDate.setHours(0, 0, 0, 0);
        endDate = new Date(customEndDate);
        endDate.setHours(23, 59, 59, 999);
        break;
      default:
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    }

    return {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString()
    };
  };

  const loadReports = async () => {
    const range = getDateRange();
    if (!range) return;

    setLoading(true);
    try {
      const [summaryData, sales, products, categories, tables, history] = await Promise.all([
        reportsAPI.getSummary(range.startDate, range.endDate),
        reportsAPI.getSales(range.startDate, range.endDate),
        reportsAPI.getTopProducts(range.startDate, range.endDate),
        reportsAPI.getSalesByCategory(range.startDate, range.endDate),
        reportsAPI.getSalesByTable(range.startDate, range.endDate),
        reportsAPI.getOrdersHistory(range.startDate, range.endDate),
      ]);

      setSummary(summaryData);
      setSalesData(sales);
      setTopProducts(products);
      setCategoryData(categories);
      setTableData(tables);
      setOrdersHistory(history);
    } catch (error) {
      console.error('Error al cargar reportes:', error);
      toast({
        title: "Error",
        description: "No se pudieron cargar los reportes",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    const range = getDateRange();
    if (!range) return;

    // Título
    doc.setFontSize(18);
    doc.text("Quinta Estacion - Reporte de Ventas", 14, 22);
    doc.setFontSize(11);
    doc.text(
      `Periodo: ${format(new Date(range.startDate), "dd/MM/yyyy", { locale: es })} - ${format(new Date(range.endDate), "dd/MM/yyyy", { locale: es })}`,
      14,
      30
    );

    // Resumen
    if (summary) {
      doc.setFontSize(14);
      doc.text("Resumen General", 14, 40);
      doc.setFontSize(10);
      doc.text(`Total de Ordenes: ${summary.total_orders}`, 14, 48);
      doc.text(`Ventas Totales: $${Number(summary.total_sales).toFixed(2)}`, 14, 54);
      doc.text(`Venta Promedio: $${Number(summary.average_sale).toFixed(2)}`, 14, 60);
      doc.text(`Items Vendidos: ${summary.total_items}`, 14, 66);
    }

    // Productos más vendidos
    if (topProducts.length > 0) {
      autoTable(doc, {
        startY: 75,
        head: [['Producto', 'Categoria', 'Cantidad', 'Ventas']],
        body: topProducts.slice(0, 10).map(p => [
          p.name,
          p.category,
          p.total_quantity.toString(),
          `$${Number(p.total_sales).toFixed(2)}`
        ]),
        theme: 'grid',
        headStyles: { fillColor: [41, 128, 185] }
      });
    }

    // Ventas por categoría
    if (categoryData.length > 0) {
      autoTable(doc, {
        startY: (doc as any).lastAutoTable.finalY + 10,
        head: [['Categoria', 'Cantidad', 'Ventas', 'Ordenes']],
        body: categoryData.map(c => [
          c.category,
          c.total_quantity.toString(),
          `$${Number(c.total_sales).toFixed(2)}`,
          c.total_orders.toString()
        ]),
        theme: 'grid',
        headStyles: { fillColor: [52, 152, 219] }
      });
    }

    doc.save(`reporte_ventas_${format(new Date(), "yyyy-MM-dd")}.pdf`);
    toast({
      title: "✅ PDF generado",
      description: "El reporte ha sido descargado",
    });
  };

  const exportToExcel = () => {
    const range = getDateRange();
    if (!range) return;

    // Crear libro de trabajo
    const wb = XLSX.utils.book_new();

    // Hoja 1: Resumen
    if (summary) {
      const summarySheet = XLSX.utils.json_to_sheet([
        { Concepto: "Total de Ordenes", Valor: summary.total_orders },
        { Concepto: "Ventas Totales", Valor: `$${Number(summary.total_sales).toFixed(2)}` },
        { Concepto: "Venta Promedio", Valor: `$${Number(summary.average_sale).toFixed(2)}` },
        { Concepto: "Items Vendidos", Valor: summary.total_items },
      ]);
      XLSX.utils.book_append_sheet(wb, summarySheet, "Resumen");
    }

    // Hoja 2: Productos más vendidos
    if (topProducts.length > 0) {
      const productsSheet = XLSX.utils.json_to_sheet(
        topProducts.map(p => ({
          Producto: p.name,
          Categoria: p.category,
          Cantidad: p.total_quantity,
          Ventas: Number(p.total_sales).toFixed(2),
          "Veces Pedido": p.times_ordered
        }))
      );
      XLSX.utils.book_append_sheet(wb, productsSheet, "Productos");
    }

    // Hoja 3: Ventas por categoría
    if (categoryData.length > 0) {
      const categorySheet = XLSX.utils.json_to_sheet(
        categoryData.map(c => ({
          Categoria: c.category,
          Cantidad: c.total_quantity,
          Ventas: Number(c.total_sales).toFixed(2),
          Ordenes: c.total_orders
        }))
      );
      XLSX.utils.book_append_sheet(wb, categorySheet, "Categorias");
    }

    // Hoja 4: Ventas por mesa
    if (tableData.length > 0) {
      const tableSheet = XLSX.utils.json_to_sheet(
        tableData.map(t => ({
          Mesa: t.is_direct_sale ? "X (Directa)" : t.table_number,
          Ordenes: t.total_orders,
          Ventas: Number(t.total_sales).toFixed(2),
          Promedio: Number(t.average_sale).toFixed(2)
        }))
      );
      XLSX.utils.book_append_sheet(wb, tableSheet, "Mesas");
    }

    // Hoja 5: Historial de órdenes
    if (ordersHistory.length > 0) {
      const historySheet = XLSX.utils.json_to_sheet(
        ordersHistory.map(o => ({
          ID: o.id,
          Mesa: o.is_direct_sale ? "X" : o.table_number,
          Total: Number(o.total).toFixed(2),
          Fecha: format(new Date(o.updated_at), "dd/MM/yyyy HH:mm", { locale: es }),
          Items: o.items.map(i => `${i.name} (${i.quantity})`).join(", ")
        }))
      );
      XLSX.utils.book_append_sheet(wb, historySheet, "Historial");
    }

    XLSX.writeFile(wb, `reporte_ventas_${format(new Date(), "yyyy-MM-dd")}.xlsx`);
    toast({
      title: "✅ Excel generado",
      description: "El reporte ha sido descargado",
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-lg">Cargando reportes...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-foreground">📊 Reportes</h2>
          <p className="text-muted-foreground">Análisis de ventas y estadísticas</p>
        </div>

        {/* Botones de exportación */}
        <div className="flex gap-2">
          <Button onClick={exportToPDF} variant="outline" className="gap-2">
            <FileText className="h-4 w-4" />
            Exportar PDF
          </Button>
          <Button onClick={exportToExcel} variant="outline" className="gap-2">
            <FileSpreadsheet className="h-4 w-4" />
            Exportar Excel
          </Button>
        </div>
      </div>

      {/* Filtros de fecha */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <CalendarIcon className="h-5 w-5" />
            Período de Análisis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <Button
              variant={dateRange === "today" ? "default" : "outline"}
              onClick={() => setDateRange("today")}
            >
              Hoy
            </Button>
            <Button
              variant={dateRange === "week" ? "default" : "outline"}
              onClick={() => setDateRange("week")}
            >
              Última Semana
            </Button>
            <Button
              variant={dateRange === "month" ? "default" : "outline"}
              onClick={() => setDateRange("month")}
            >
              Último Mes
            </Button>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant={dateRange === "custom" ? "default" : "outline"}
                  className="gap-2"
                >
                  <CalendarIcon className="h-4 w-4" />
                  Personalizado
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <div className="p-4 space-y-4">
                  <div>
                    <p className="text-sm font-medium mb-2">Fecha Inicio</p>
                    <Calendar
                      mode="single"
                      selected={customStartDate}
                      onSelect={(date) => {
                        setCustomStartDate(date);
                        setDateRange("custom");
                      }}
                      locale={es}
                    />
                  </div>
                  <div>
                    <p className="text-sm font-medium mb-2">Fecha Fin</p>
                    <Calendar
                      mode="single"
                      selected={customEndDate}
                      onSelect={(date) => {
                        setCustomEndDate(date);
                        setDateRange("custom");
                      }}
                      locale={es}
                    />
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>
          {dateRange === "custom" && customStartDate && customEndDate && (
            <p className="text-sm text-muted-foreground mt-2">
              {format(customStartDate, "dd/MM/yyyy", { locale: es })} - {format(customEndDate, "dd/MM/yyyy", { locale: es })}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Resumen General */}
      {summary && (
        <div className="grid gap-4 md:grid-cols-4">
          <Card className="border-primary/20 bg-primary/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <ShoppingCart className="h-4 w-4" />
                Total Órdenes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-primary">{summary.total_orders}</div>
            </CardContent>
          </Card>
          <Card className="border-green-500/20 bg-green-500/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                Ventas Totales
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-600">
                ${Number(summary.total_sales).toFixed(2)}
              </div>
            </CardContent>
          </Card>
          <Card className="border-blue-500/20 bg-blue-500/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Venta Promedio
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-600">
                ${Number(summary.average_sale).toFixed(2)}
              </div>
            </CardContent>
          </Card>
          <Card className="border-purple-500/20 bg-purple-500/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Package className="h-4 w-4" />
                Items Vendidos
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-purple-600">{summary.total_items}</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Productos más vendidos */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Productos Más Vendidos
          </CardTitle>
          <CardDescription>Top 10 productos por ventas</CardDescription>
        </CardHeader>
        <CardContent>
          {topProducts.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No hay datos disponibles</p>
          ) : (
            <ScrollArea className="h-[400px]">
              <div className="space-y-2">
                {topProducts.slice(0, 10).map((product, index) => (
                  <Card key={index} className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-lg font-bold">
                            #{index + 1}
                          </Badge>
                          <div>
                            <h4 className="font-semibold">{product.name}</h4>
                            <p className="text-sm text-muted-foreground">{product.category}</p>
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-primary">
                          ${Number(product.total_sales).toFixed(2)}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {product.total_quantity} vendidos
                        </p>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Ventas por categoría */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Ventas por Categoría
          </CardTitle>
        </CardHeader>
        <CardContent>
          {categoryData.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No hay datos disponibles</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {categoryData.map((category, index) => (
                <Card key={index} className="p-4">
                  <h4 className="font-semibold text-lg mb-2">{category.category}</h4>
                  <Separator className="my-2" />
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Ventas:</span>
                      <span className="font-bold text-primary">
                        ${Number(category.total_sales).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Cantidad:</span>
                      <span className="font-semibold">{category.total_quantity}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Órdenes:</span>
                      <span className="font-semibold">{category.total_orders}</span>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Ventas por mesa con detalle */}
<Card>
  <CardHeader>
    <CardTitle>Ventas por Mesa - Detalle de Productos</CardTitle>
    <CardDescription>Qué se vendió en cada mesa</CardDescription>
  </CardHeader>
  <CardContent>
    {tableData.length === 0 ? (
      <p className="text-center text-muted-foreground py-8">No hay datos disponibles</p>
    ) : (
      <div className="space-y-4">
        {tableData.map((table, index) => (
          <Card key={index} className="border-2">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-xl">
                    Mesa {table.is_direct_sale ? "X (Venta Directa)" : table.table_number}
                  </CardTitle>
                  <CardDescription>
                    {table.total_orders} órdenes • Promedio: ${Number(table.average_sale).toFixed(2)}
                  </CardDescription>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-primary">
                    ${Number(table.total_sales).toFixed(2)}
                  </p>
                  <p className="text-sm text-muted-foreground">Total Ventas</p>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Separator className="mb-4" />
              <h4 className="font-semibold mb-3 text-sm text-muted-foreground">
                Productos Vendidos:
              </h4>
              <div className="grid gap-2 md:grid-cols-2">
                {table.products.map((product, pIndex) => (
                  <div 
                    key={pIndex} 
                    className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                  >
                    <div className="flex-1">
                      <p className="font-medium">{product.name}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="text-xs">
                          {product.category}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          x{product.total_quantity}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-primary">
                        ${Number(product.total_sales).toFixed(2)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    )}
  </CardContent>
</Card>
    </div>
  );
};

export default ReportsView;