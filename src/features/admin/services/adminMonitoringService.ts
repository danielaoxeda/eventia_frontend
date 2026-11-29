import api from "@/shared/services/api";
import type { MonitoringDashboardResponse } from "../types/admin.types";

export const adminMonitoringService = {
  // Obtiene el resumen completo del panel de monitoreo
  async getDashboardData(): Promise<MonitoringDashboardResponse> {
    const { data } = await api.get<MonitoringDashboardResponse>("/api/admin/monitoring");
    return data;
  },
};
