import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import CategoriesHeader from "../components/CategoriesHeader";
import CategoriesTable, { type StatusFilter } from "../components/CategoriesTable";
import CategoryModal from "../components/CategoryModal";
import { adminCategoriesService } from "../services/adminCategoriesService";
import type { AdminCategory, CategoryFormData, PageResponse } from "../types/admin.types";
import { getErrorMessage } from "../utils/apiAdapter";

const PAGE_SIZE = 8;

const EMPTY_PAGE: PageResponse<AdminCategory> = {
  content: [],
  totalElements: 0,
  totalPages: 0,
  size: PAGE_SIZE,
  number: 0,
  first: true,
  last: true,
};

export default function AdminCategoriesPage() {
  const [pageData, setPageData] = useState<PageResponse<AdminCategory>>(EMPTY_PAGE);
  const [pageIndex, setPageIndex] = useState(0);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("Todas");
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [categoryToEdit, setCategoryToEdit] = useState<AdminCategory | null>(null);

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
    adminCategoriesService
      .getCategories({
        page: pageIndex,
        size: PAGE_SIZE,
        search: debouncedSearch,
        active: statusFilter === "Todas" ? undefined : statusFilter === "Activa",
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

  const handleSearchChange = (value: string) => {
    setSearch(value);
    if (!value) {
      setDebouncedSearch("");
    }
    setPageIndex(0);
  };

  const handleStatusFilterChange = (status: StatusFilter) => {
    setStatusFilter(status);
    setPageIndex(0);
  };

  const handleNuevaCategoria = () => {
    setCategoryToEdit(null);
    setModalOpen(true);
  };

  const handleEdit = (category: AdminCategory) => {
    setCategoryToEdit(category);
    setModalOpen(true);
  };

  const handleSave = async (formData: CategoryFormData) => {
    if (categoryToEdit) {
      await adminCategoriesService.updateCategory(categoryToEdit.id, formData);
    } else {
      await adminCategoriesService.createCategory(formData);
      setPageIndex(0);
    }
    setModalOpen(false);
    reload();
  };

  const handleToggleStatus = async (category: AdminCategory) => {
    if (category.active) {
      const confirm = await Swal.fire({
        icon: "warning",
        title: "¿Desactivar categoría?",
        text: `Los eventos de "${category.name}" dejarán de mostrarse en el catálogo público mientras esté inactiva.`,
        showCancelButton: true,
        confirmButtonText: "Desactivar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#dc2626",
      });
      if (!confirm.isConfirmed) return;
    }
    setError(null);
    setBusyId(category.id);
    try {
      await adminCategoriesService.toggleCategoryStatus(category.id, !category.active);
      reload();
    } catch (e: unknown) {
      setError(getErrorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="w-full pb-12 space-y-6">
      <CategoriesHeader onNuevaCategoria={handleNuevaCategoria} />

      {error && (
        <div className="p-3 text-xs rounded-xl bg-error-container/30 border border-error-container text-error font-medium">
          {error}
        </div>
      )}

      <CategoriesTable
        page={pageData}
        loading={isLoading}
        busyId={busyId}
        search={search}
        statusFilter={statusFilter}
        onSearchChange={handleSearchChange}
        onStatusFilterChange={handleStatusFilterChange}
        onPageChange={setPageIndex}
        onEdit={handleEdit}
        onToggleStatus={handleToggleStatus}
      />

      <CategoryModal
        key={`${categoryToEdit?.id ?? "new"}-${modalOpen}`}
        open={modalOpen}
        categoryToEdit={categoryToEdit}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
