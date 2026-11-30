import { useEffect, useState } from "react";
import ActiveEventsTable from "../components/ActiveEventsTable";
import KpiCard from "../components/KpiCard";
import MonitoringHeader from "../components/MonitoringHeader";
import RevenueTimelineChart from "../components/RevenueTimelineChart";
import TicketFlowChart from "../components/TicketFlowChart";
import { adminMonitoringService } from "../services/adminMonitoringService";
import type { MonitoringDashboardResponse } from "../types/admin.types";
import { calculatePercentage, formatCurrency } from "../utils/adminFormatters";
import { getErrorMessage } from "../utils/apiAdapter";

export default function AdminMonitoringPage() {
  const [data, setData] = useState<MonitoringDashboardResponse | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminMonitoringService
      .getDashboardData()
      .then(setData)
      .catch((e: unknown) => setError(getErrorMessage(e)));
  }, []);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setError(null);
    adminMonitoringService
      .getDashboardData()
      .then(setData)
      .catch((e: unknown) => setError(getErrorMessage(e)))
      .finally(() => {
        setIsRefreshing(false);
      });
  };

  if (!data) {
    if (error) {
      return (
        <div className="py-24 flex flex-col items-center justify-center gap-3 text-center">
          <p className="text-sm font-semibold text-error">{error}</p>
          <button
            type="button"
            onClick={handleRefresh}
            className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold hover:opacity-90 transition-opacity"
          >
            Reintentar
          </button>
        </div>
      );
    }
    return (
      <div className="py-24 flex flex-col items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-sm font-semibold text-on-surface-variant">
          Cargando indicadores del panel...
        </p>
      </div>
    );
  }

  const totalRevenue = data.kpis.totalRevenue.value;
  const totalOrders = data.kpis.processedOrders.value;
  const averageOrderTicket = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  const totalSoldInActive = data.activeEvents.reduce((sum, evt) => sum + evt.ticketsSold, 0);
  const totalCapacityInActive = data.activeEvents.reduce((sum, evt) => sum + evt.capacity, 0);
  const globalOccupancy = calculatePercentage(totalSoldInActive, totalCapacityInActive);

  return (
    <div className="w-full pb-12 space-y-6">
      <MonitoringHeader onRefresh={handleRefresh} isRefreshing={isRefreshing} />

      {error && (
        <div className="p-3 text-xs rounded-xl bg-error-container/30 border border-error-container text-error font-medium">
          {error}
        </div>
      )}

      {/* Tarjetas de KPIs principales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-5">
        <KpiCard kind="totalRevenue" metric={data.kpis.totalRevenue} />
        <KpiCard
          kind="processedOrders"
          metric={data.kpis.processedOrders}
          subtitle={`Ticket promedio: ${formatCurrency(averageOrderTicket)}`}
        />
        <KpiCard
          kind="issuedTickets"
          metric={data.kpis.issuedTickets}
          subtitle={`Ocupación de cartelera: ${globalOccupancy}%`}
        />
        <KpiCard
          kind="activeOrganizers"
          metric={data.kpis.activeOrganizers}
          subtitle={`${data.activeEvents.length} evento(s) en cartelera`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Gráfico 1: Evolución mensual de ingresos */}
        <RevenueTimelineChart data={data.revenueTimeline} />
        {/* Gráfico 2: Comparativa de tickets emitidos vs órdenes */}
        <TicketFlowChart
          data={data.ticketFlow}
          revenueTimeline={data.revenueTimeline}
        />
      </div>

      {/* Tabla de eventos activos */}
      <ActiveEventsTable events={data.activeEvents} />
    </div>
  );
}
