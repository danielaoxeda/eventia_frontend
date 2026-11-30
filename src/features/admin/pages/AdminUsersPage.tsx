import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import UserModal from "../components/UserModal";
import UsersFilters, { type StatusFilter } from "../components/UsersFilters";
import UsersHeader from "../components/UsersHeader";
import UsersTable from "../components/UsersTable";
import { adminUsersService } from "../services/adminUsersService";
import type {
  AdminUser,
  CreateUserFormData,
  PageResponse,
  UserFormData,
} from "../types/admin.types";
import { getErrorMessage } from "../utils/apiAdapter";

const PAGE_SIZE = 7;

const EMPTY_PAGE: PageResponse<AdminUser> = {
  content: [],
  totalElements: 0,
  totalPages: 0,
  size: PAGE_SIZE,
  number: 0,
  first: true,
  last: true,
};

export default function AdminUsersPage() {
  const [pageData, setPageData] = useState<PageResponse<AdminUser>>(EMPTY_PAGE);
  const [pageIndex, setPageIndex] = useState(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("Todos");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState<AdminUser | null>(null);

  const requestKey = `${pageIndex}|${debouncedSearch}|${statusFilter}|${reloadKey}`;
  const isLoading = loadedKey !== requestKey;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => {
      window.clearTimeout(timer);
    };
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    adminUsersService
      .getUsers({
        page: pageIndex,
        size: PAGE_SIZE,
        search: debouncedSearch,
        active: statusFilter === "Todos" ? undefined : statusFilter === "Activo",
      })
      .then((result) => {
        if (cancelled) return;
        if (result.content.length === 0 && result.totalElements > 0 && pageIndex > 0) {
          setPageIndex(Math.max(0, result.totalPages - 1));
          return;
        }
        setPageData(result);
        setError(null);
        setLoadedKey(requestKey);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(getErrorMessage(e));
          setLoadedKey(requestKey);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [pageIndex, debouncedSearch, statusFilter, reloadKey, requestKey]);

  const reload = () => setReloadKey((k) => k + 1);

  const handleSearch = (value: string) => {
    setSearch(value);
    if (!value) {
      setDebouncedSearch("");
    }
    setPageIndex(0);
  };

  const handleStatusFilter = (status: StatusFilter) => {
    setStatusFilter(status);
    setPageIndex(0);
  };

  const handleToggleStatus = async (user: AdminUser) => {
    if (user.active) {
      const confirm = await Swal.fire({
        icon: "warning",
        title: "¿Desactivar organizador?",
        text: `Se suspenderá el acceso de ${user.firstName} ${user.lastName} al panel y sus eventos no se mostrarán en el catálogo público mientras esté inactivo.`,
        showCancelButton: true,
        confirmButtonText: "Desactivar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#dc2626",
      });
      if (!confirm.isConfirmed) return;
    }
    setError(null);
    setBusyId(user.id);
    try {
      await adminUsersService.toggleUserStatus(user.id, !user.active);
      reload();
    } catch (e: unknown) {
      setError(getErrorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const handleEdit = (user: AdminUser) => {
    setUserToEdit(user);
    setModalOpen(true);
  };

  const handleNuevoOrganizador = () => {
    setUserToEdit(null);
    setModalOpen(true);
  };

  const handleSave = async (form: UserFormData | CreateUserFormData) => {
    if (userToEdit) {
      await adminUsersService.updateUser(userToEdit.id, form);
    } else if ("password" in form) {
      await adminUsersService.createUser(form);
      setPageIndex(0);
    }
    setModalOpen(false);
    reload();
  };

  return (
    <div className="w-full pb-12 space-y-6">
      <UsersHeader onNuevoOrganizador={handleNuevoOrganizador} />

      <UsersFilters
        statusFilter={statusFilter}
        search={search}
        onStatusFilter={handleStatusFilter}
        onSearch={handleSearch}
      />

      {error && (
        <div className="p-3 text-xs rounded-xl bg-error-container/30 border border-error-container text-error font-medium">
          {error}
        </div>
      )}

      <UsersTable
        page={pageData}
        loading={isLoading}
        busyId={busyId}
        onPageChange={setPageIndex}
        onToggleStatus={handleToggleStatus}
        onEdit={handleEdit}
      />

      <UserModal
        key={`${userToEdit?.id ?? "new"}-${modalOpen}`}
        open={modalOpen}
        userToEdit={userToEdit}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
