"use client";

import { useState, useEffect, Fragment } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { apiRequest } from "@/lib/api";
import toast from "react-hot-toast";

interface OptionValue {
  id: number;
  meal_option_group_id: number;
  name: string;
  name_ar: string;
  price_modifier: number;
  is_available: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

interface OptionGroup {
  id: number;
  name: string;
  name_ar: string;
  type: string;
  is_required: boolean;
  sort_order: number;
  is_active: boolean;
  values: OptionValue[];
  created_at: string;
  updated_at: string;
}

const TYPE_OPTIONS = [
  { value: "single_choice", label: "Single choice" },
  { value: "multiple_choice", label: "Multiple choice" },
];

export default function MealAddonsPage() {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [groups, setGroups] = useState<OptionGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  // Create group form
  const [groupForm, setGroupForm] = useState({
    name: "",
    name_ar: "",
    type: "single_choice",
    is_required: false,
    sort_order: "1",
    is_active: true,
  });
  const [groupErrors, setGroupErrors] = useState<Record<string, string>>({});

  // Add value modal
  const [showAddValueModal, setShowAddValueModal] = useState(false);
  const [groupForValue, setGroupForValue] = useState<OptionGroup | null>(null);
  const [valueForm, setValueForm] = useState({
    name: "",
    name_ar: "",
    price_modifier: "",
    is_available: true,
    sort_order: "1",
  });
  const [valueErrors, setValueErrors] = useState<Record<string, string>>({});
  const [isAddingValue, setIsAddingValue] = useState(false);

  // Edit option group modal
  const [showEditModal, setShowEditModal] = useState(false);
  const [groupToEdit, setGroupToEdit] = useState<OptionGroup | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    is_required: false,
    sort_order: 1,
    is_active: true,
  });
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [isLoadingGroup, setIsLoadingGroup] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  // Delete option group
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [groupToDelete, setGroupToDelete] = useState<OptionGroup | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Edit option value (in values section)
  const [showEditValueModal, setShowEditValueModal] = useState(false);
  const [valueToEdit, setValueToEdit] = useState<OptionValue | null>(null);
  const [groupForEditValue, setGroupForEditValue] = useState<OptionGroup | null>(null);
  const [valueEditForm, setValueEditForm] = useState({ price_modifier: 0, is_available: true });
  const [isUpdatingValue, setIsUpdatingValue] = useState(false);

  // Delete option value (in values section)
  const [showDeleteValueModal, setShowDeleteValueModal] = useState(false);
  const [valueToDelete, setValueToDelete] = useState<OptionValue | null>(null);
  const [groupForDeleteValue, setGroupForDeleteValue] = useState<OptionGroup | null>(null);
  const [isDeletingValue, setIsDeletingValue] = useState(false);

  const fetchGroups = async () => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem("token");
      const response = await apiRequest("/v1/admin/listMealOptionGroups", {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.code === 200 && response.meal_option_groups) {
        setGroups(response.meal_option_groups);
      } else {
        toast.error(response.message || "Failed to fetch option groups");
        setGroups([]);
      }
    } catch (error) {
      console.error("Error fetching option groups:", error);
      toast.error("Failed to load option groups.");
      setGroups([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchGroups();
  }, []);

  // Pagination
  const totalPages = Math.ceil(groups.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedGroups = groups.slice(startIndex, endIndex);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    setExpandedId(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Get specific meal option group (GET /v1/admin/getMealOptionGroup/:id)
  const fetchOptionGroupById = async (id: number) => {
    setIsLoadingGroup(true);
    try {
      const token = localStorage.getItem("token");
      const response = await apiRequest(`/v1/admin/getMealOptionGroup/${id}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });
      const r = response as { meal_option_group?: OptionGroup; option_group?: OptionGroup; data?: OptionGroup };
      const group = r.meal_option_group ?? r.option_group ?? r.data;
      if (response.code === 200 && group) {
        setGroupToEdit(group);
        setEditForm({
          name: group.name ?? "",
          is_required: !!group.is_required,
          sort_order: group.sort_order ?? 1,
          is_active: group.is_active ?? true,
        });
        setEditErrors({});
      } else {
        toast.error((response as { message?: string }).message || "Failed to load option group");
        setShowEditModal(false);
      }
    } catch (error) {
      console.error("Error fetching option group:", error);
      toast.error("Failed to load option group");
      setShowEditModal(false);
    } finally {
      setIsLoadingGroup(false);
    }
  };

  const openEditModal = (group: OptionGroup) => {
    setGroupToEdit(group);
    setEditForm({
      name: group.name ?? "",
      is_required: !!group.is_required,
      sort_order: group.sort_order ?? 1,
      is_active: group.is_active ?? true,
    });
    setEditErrors({});
    setShowEditModal(true);
    fetchOptionGroupById(group.id);
  };

  const closeEditModal = () => {
    setShowEditModal(false);
    setGroupToEdit(null);
    setIsUpdating(false);
  };

  const handleEditInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    setEditForm((f) => ({
      ...f,
      [name]: type === "checkbox" ? checked : name === "sort_order" ? (value === "" ? 0 : Number(value)) : value,
    }));
    if (editErrors[name]) setEditErrors((err) => ({ ...err, [name]: "" }));
  };

  const validateEditForm = () => {
    const err: Record<string, string> = {};
    if (!editForm.name.trim()) err.name = "Name is required";
    if (editForm.sort_order < 0) err.sort_order = "Valid sort order is required";
    setEditErrors(err);
    return Object.keys(err).length === 0;
  };

  // Update meal option group (PUT/POST /v1/admin/updateMealOptionGroup/:id)
  const handleUpdateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupToEdit || !validateEditForm()) return;
    setIsUpdating(true);
    try {
      const token = localStorage.getItem("token");
      const payload = {
        name: editForm.name.trim(),
        is_required: editForm.is_required,
        sort_order: editForm.sort_order,
        is_active: editForm.is_active,
      };
      const response = await apiRequest(
        `/v1/admin/updateMealOptionGroup/${groupToEdit.id}`,
        {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (response.code === 200) {
        toast.success((response as { message?: string }).message || "Option group updated");
        closeEditModal();
        fetchGroups();
      } else {
        toast.error((response as { message?: string }).message || "Failed to update option group");
      }
    } catch (error) {
      console.error("Error updating option group:", error);
      toast.error("Something went wrong.");
    } finally {
      setIsUpdating(false);
    }
  };

  const openDeleteModal = (group: OptionGroup) => {
    setGroupToDelete(group);
    setShowDeleteModal(true);
  };

  const closeDeleteModal = () => {
    setShowDeleteModal(false);
    setGroupToDelete(null);
    setIsDeleting(false);
  };

  // Delete meal option group (DELETE /v1/admin/deleteMealOptionGroup/:id)
  const handleDeleteGroup = async () => {
    if (!groupToDelete) return;
    setIsDeleting(true);
    try {
      const token = localStorage.getItem("token");
      const response = await apiRequest(
        `/v1/admin/deleteMealOptionGroup/${groupToDelete.id}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (response.code === 200 || response.code === 204) {
        toast.success((response as { message?: string }).message || "Option group deleted");
        closeDeleteModal();
        fetchGroups();
      } else {
        toast.error((response as { message?: string }).message || "Failed to delete option group");
      }
    } catch (error) {
      console.error("Error deleting option group:", error);
      toast.error("Something went wrong.");
    } finally {
      setIsDeleting(false);
    }
  };

  const openEditValueModal = (group: OptionGroup, value: OptionValue) => {
    setGroupForEditValue(group);
    setValueToEdit(value);
    setValueEditForm({
      price_modifier: value.price_modifier ?? 0,
      is_available: value.is_available ?? true,
    });
    setShowEditValueModal(true);
  };

  const closeEditValueModal = () => {
    setShowEditValueModal(false);
    setValueToEdit(null);
    setGroupForEditValue(null);
    setIsUpdatingValue(false);
  };

  // Update option value (PUT /v1/admin/updateMealOptionValue/:valueId)
  const handleUpdateValue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valueToEdit) return;
    setIsUpdatingValue(true);
    try {
      const token = localStorage.getItem("token");
      const payload = {
        price_modifier: Number(valueEditForm.price_modifier),
        is_available: valueEditForm.is_available,
      };
      const response = await apiRequest(
        `/v1/admin/updateMealOptionValue/${valueToEdit.id}`,
        {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (response.code === 200) {
        toast.success((response as { message?: string }).message || "Value updated");
        closeEditValueModal();
        fetchGroups();
      } else {
        toast.error((response as { message?: string }).message || "Failed to update value");
      }
    } catch (error) {
      console.error("Error updating option value:", error);
      toast.error("Something went wrong.");
    } finally {
      setIsUpdatingValue(false);
    }
  };

  const openDeleteValueModal = (group: OptionGroup, value: OptionValue) => {
    setGroupForDeleteValue(group);
    setValueToDelete(value);
    setShowDeleteValueModal(true);
  };

  const closeDeleteValueModal = () => {
    setShowDeleteValueModal(false);
    setValueToDelete(null);
    setGroupForDeleteValue(null);
    setIsDeletingValue(false);
  };

  // Delete option value (DELETE /v1/admin/deleteMealOptionValue/:valueId)
  const handleDeleteValue = async () => {
    if (!valueToDelete) return;
    setIsDeletingValue(true);
    try {
      const token = localStorage.getItem("token");
      const response = await apiRequest(
        `/v1/admin/deleteMealOptionValue/${valueToDelete.id}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (response.code === 200 || response.code === 204) {
        toast.success((response as { message?: string }).message || "Value deleted");
        closeDeleteValueModal();
        fetchGroups();
      } else {
        toast.error((response as { message?: string }).message || "Failed to delete value");
      }
    } catch (error) {
      console.error("Error deleting option value:", error);
      toast.error("Something went wrong.");
    } finally {
      setIsDeletingValue(false);
    }
  };

  const handleGroupInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    setGroupForm((f) => ({ ...f, [name]: type === "checkbox" ? checked : value }));
    if (groupErrors[name]) setGroupErrors((e) => ({ ...e, [name]: "" }));
  };

  const validateGroupForm = () => {
    const err: Record<string, string> = {};
    if (!groupForm.name.trim()) err.name = "Name is required";
    if (!groupForm.name_ar.trim()) err.name_ar = "Arabic name is required";
    if (!groupForm.sort_order || parseInt(groupForm.sort_order, 10) < 0)
      err.sort_order = "Valid sort order is required";
    setGroupErrors(err);
    return Object.keys(err).length === 0;
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateGroupForm()) {
      toast.error("Please fix errors before submitting");
      return;
    }
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem("token");
      const payload = {
        name: groupForm.name.trim(),
        name_ar: groupForm.name_ar.trim(),
        type: groupForm.type,
        is_required: groupForm.is_required,
        sort_order: parseInt(groupForm.sort_order, 10),
        is_active: groupForm.is_active,
      };
      const response = await apiRequest("/v1/admin/createMealOptionGroup", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.code === 201 || response.code === 200) {
        toast.success(response.message || "Option group created");
        setGroupForm({
          name: "",
          name_ar: "",
          type: "single_choice",
          is_required: false,
          sort_order: "1",
          is_active: true,
        });
        setShowCreateForm(false);
        fetchGroups();
      } else {
        toast.error(response.message || "Failed to create option group");
      }
    } catch (error) {
      console.error("Error creating option group:", error);
      toast.error("Something went wrong.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const openAddValueModal = (group: OptionGroup) => {
    setGroupForValue(group);
    setValueForm({
      name: "",
      name_ar: "",
      price_modifier: "",
      is_available: true,
      sort_order: String((group.values?.length ?? 0) + 1),
    });
    setValueErrors({});
    setShowAddValueModal(true);
  };

  const closeAddValueModal = () => {
    setShowAddValueModal(false);
    setGroupForValue(null);
    setValueForm({ name: "", name_ar: "", price_modifier: "", is_available: true, sort_order: "1" });
    setValueErrors({});
  };

  const handleValueInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    setValueForm((f) => ({ ...f, [name]: type === "checkbox" ? checked : value }));
    if (valueErrors[name]) setValueErrors((e) => ({ ...e, [name]: "" }));
  };

  const validateValueForm = () => {
    const err: Record<string, string> = {};
    if (!valueForm.name.trim()) err.name = "Name is required";
    if (!valueForm.name_ar.trim()) err.name_ar = "Arabic name is required";
    if (valueForm.price_modifier !== "" && isNaN(parseFloat(valueForm.price_modifier)))
      err.price_modifier = "Valid number required";
    if (!valueForm.sort_order || parseInt(valueForm.sort_order, 10) < 0)
      err.sort_order = "Valid sort order is required";
    setValueErrors(err);
    return Object.keys(err).length === 0;
  };

  const handleAddValue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupForValue || !validateValueForm()) return;
    setIsAddingValue(true);
    try {
      const token = localStorage.getItem("token");
      const payload = {
        name: valueForm.name.trim(),
        name_ar: valueForm.name_ar.trim(),
        price_modifier: valueForm.price_modifier === "" ? 0 : parseFloat(valueForm.price_modifier),
        is_available: valueForm.is_available,
        sort_order: parseInt(valueForm.sort_order, 10),
      };
      const response = await apiRequest(
        `/v1/admin/mealOptionGroups/${groupForValue.id}/values`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (response.code === 201 || response.code === 200) {
        toast.success(response.message || "Option value created");
        closeAddValueModal();
        fetchGroups();
      } else {
        toast.error(response.message || "Failed to create option value");
      }
    } catch (error) {
      console.error("Error adding option value:", error);
      toast.error("Something went wrong.");
    } finally {
      setIsAddingValue(false);
    }
  };

  const toggleExpand = (id: number) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="p-8">
      <div className="mb-8 flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 bg-clip-text text-transparent">
            Meal Add-ons
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-2">
            Manage option groups and values (e.g. sauce size, extras)
          </p>
        </div>
        <motion.button
          onClick={() => setShowCreateForm(!showCreateForm)}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className={`px-6 py-3 rounded-xl font-semibold shadow-lg transition-all cursor-pointer ${
            showCreateForm
              ? "bg-red-500 hover:bg-red-600 text-white"
              : "bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 text-white hover:shadow-xl"
          }`}
        >
          {showCreateForm ? "Cancel" : "+ Create option group"}
        </motion.button>
      </div>

      {/* Create option group form */}
      <AnimatePresence>
        {showCreateForm && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="mb-8"
          >
            <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl border border-slate-200/50 dark:border-white/10 shadow-xl p-8">
              <h2 className="text-xl font-bold text-slate-800 dark:text-white mb-6">
                Create option group
              </h2>
              <form onSubmit={handleCreateGroup} className="space-y-4 max-w-2xl">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Name (EN) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={groupForm.name}
                      onChange={handleGroupInputChange}
                      className={`w-full px-4 py-3 rounded-xl border ${
                        groupErrors.name ? "border-red-500" : "border-slate-300 dark:border-slate-600"
                      } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none`}
                      placeholder="e.g. Sauce"
                    />
                    {groupErrors.name && (
                      <p className="text-red-500 text-sm mt-1">{groupErrors.name}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Name (AR) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="name_ar"
                      value={groupForm.name_ar}
                      onChange={handleGroupInputChange}
                      className={`w-full px-4 py-3 rounded-xl border ${
                        groupErrors.name_ar ? "border-red-500" : "border-slate-300 dark:border-slate-600"
                      } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none`}
                      placeholder="صلصة"
                      dir="rtl"
                    />
                    {groupErrors.name_ar && (
                      <p className="text-red-500 text-sm mt-1">{groupErrors.name_ar}</p>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Type
                    </label>
                    <select
                      name="type"
                      value={groupForm.type}
                      onChange={handleGroupInputChange}
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none cursor-pointer"
                    >
                      {TYPE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Sort order <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="sort_order"
                      value={groupForm.sort_order}
                      onChange={handleGroupInputChange}
                      className={`w-full px-4 py-3 rounded-xl border ${
                        groupErrors.sort_order ? "border-red-500" : "border-slate-300 dark:border-slate-600"
                      } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none`}
                      min={0}
                    />
                    {groupErrors.sort_order && (
                      <p className="text-red-500 text-sm mt-1">{groupErrors.sort_order}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-6">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      name="is_required"
                      checked={groupForm.is_required}
                      onChange={handleGroupInputChange}
                      className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                    />
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Required
                    </span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      name="is_active"
                      checked={groupForm.is_active}
                      onChange={handleGroupInputChange}
                      className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                    />
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Active
                    </span>
                  </label>
                </div>
                <div className="flex gap-3 pt-2">
                  <motion.button
                    type="submit"
                    disabled={isSubmitting}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="px-6 py-3 rounded-xl font-semibold bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 text-white shadow-lg cursor-pointer disabled:opacity-50"
                  >
                    {isSubmitting ? "Creating..." : "Create group"}
                  </motion.button>
                  <motion.button
                    type="button"
                    onClick={() => setShowCreateForm(false)}
                    disabled={isSubmitting}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="px-6 py-3 rounded-xl font-semibold border-2 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    Cancel
                  </motion.button>
                </div>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* List */}
      <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl border border-slate-200/50 dark:border-white/10 shadow-xl p-4 sm:p-6 md:p-8">
        {isLoading ? (
          <div className="text-center py-12">
            <div className="w-12 h-12 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin mx-auto mb-4" />
            <p className="text-slate-600 dark:text-slate-400">Loading option groups...</p>
          </div>
        ) : groups.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-lg font-medium text-slate-600 dark:text-slate-400">
              No option groups yet
            </p>
            <p className="text-sm text-slate-500 mt-2">
              Create an option group (e.g. Sauce, Extras) then add values to it.
            </p>
          </div>
        ) : (
          <>
          <div className="overflow-x-auto -mx-2 sm:mx-0">
            <table className="w-full min-w-[960px]">
              <thead className="bg-gradient-to-r from-slate-100 to-slate-50 dark:from-slate-700 dark:to-slate-800">
                <tr>
                  <th className="px-2 sm:px-3 py-2.5 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase w-12 sm:w-auto">
                    ID
                  </th>
                  <th className="px-2 sm:px-3 py-2.5 text-left text-xs font-bold text-slate-700 dark:text-slate-300 uppercase min-w-[100px]">
                    Name
                  </th>
                  <th className="px-2 sm:px-3 py-2.5 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase w-28 sm:w-auto">
                    Type
                  </th>
                  <th className="px-2 sm:px-3 py-2.5 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase w-16 sm:w-auto">
                    Required
                  </th>
                  <th className="px-2 sm:px-3 py-2.5 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase w-12 sm:w-auto">
                    Sort
                  </th>
                  <th className="px-2 sm:px-3 py-2.5 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase w-20 sm:w-auto">
                    Status
                  </th>
                  <th className="px-2 sm:px-3 py-2.5 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase w-16 sm:w-auto">
                    Values
                  </th>
                  <th className="px-2 sm:px-3 py-2.5 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase min-w-[200px] w-[200px]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                {paginatedGroups.map((group, index) => (
                  <Fragment key={group.id}>
                    <motion.tr
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.03 }}
                      className="hover:bg-slate-50 dark:hover:bg-slate-700/50"
                    >
                      <td className="px-2 sm:px-3 py-2 text-sm text-slate-900 dark:text-slate-100 text-center font-medium whitespace-nowrap">
                        {group.id}
                      </td>
                      <td className="px-2 sm:px-3 py-2 text-sm text-slate-900 dark:text-slate-100 min-w-0">
                        <div className="font-medium truncate max-w-[140px] sm:max-w-none" title={group.name}>{group.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[140px] sm:max-w-none" dir="rtl" title={group.name_ar}>{group.name_ar}</div>
                      </td>
                      <td className="px-2 sm:px-3 py-2 text-center whitespace-nowrap">
                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300 capitalize">
                          {group.type.replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-2 sm:px-3 py-2 text-center text-sm whitespace-nowrap">
                        {group.is_required ? (
                          <span className="text-amber-600 dark:text-amber-400 font-medium">Yes</span>
                        ) : (
                          <span className="text-slate-500">No</span>
                        )}
                      </td>
                      <td className="px-2 sm:px-3 py-2 text-sm text-slate-900 dark:text-slate-100 text-center whitespace-nowrap">
                        {group.sort_order}
                      </td>
                      <td className="px-2 sm:px-3 py-2 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                            group.is_active
                              ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                              : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400"
                          }`}
                        >
                          {group.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-2 sm:px-3 py-2 text-center whitespace-nowrap">
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                          {group.values?.length ?? 0}
                        </span>
                        <motion.button
                          type="button"
                          onClick={() => toggleExpand(group.id)}
                          className="ml-1 p-1 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded cursor-pointer align-middle"
                          title={expandedId === group.id ? "Collapse" : "Show values"}
                        >
                          <svg
                            className={`w-4 h-4 inline transition-transform ${expandedId === group.id ? "rotate-180" : ""}`}
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                        </motion.button>
                      </td>
                      <td className="px-2 sm:px-3 py-2 align-middle">
                        <div className="flex items-center justify-center gap-1.5 flex-nowrap min-w-[180px]">
                          <motion.button
                            onClick={() => openEditModal(group)}
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            className="inline-flex items-center gap-1 shrink-0 px-2 py-1 rounded-lg text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 hover:bg-amber-100 dark:hover:bg-amber-900/30 border border-amber-200/60 dark:border-amber-700/50 transition-colors cursor-pointer"
                            title="Edit group"
                          >
                            <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                            Edit
                          </motion.button>
                          <motion.button
                            onClick={() => openAddValueModal(group)}
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            className="inline-flex items-center gap-1 shrink-0 px-2 py-1 rounded-lg text-xs font-medium text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-900/20 hover:bg-cyan-100 dark:hover:bg-cyan-900/30 border border-cyan-200/60 dark:border-cyan-700/50 transition-colors cursor-pointer"
                            title="Add value"
                          >
                            <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                            Add value
                          </motion.button>
                          <motion.button
                            onClick={() => openDeleteModal(group)}
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            className="inline-flex items-center gap-1 shrink-0 px-2 py-1 rounded-lg text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 border border-red-200/60 dark:border-red-700/50 transition-colors cursor-pointer"
                            title="Delete group"
                          >
                            <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                            Delete
                          </motion.button>
                        </div>
                      </td>
                    </motion.tr>
                    <AnimatePresence>
                      {expandedId === group.id && group.values && group.values.length > 0 && (
                        <motion.tr
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="bg-slate-50 dark:bg-slate-800/50"
                        >
                          <td colSpan={8} className="px-4 py-4">
                            <div className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">
                              Values for {group.name}
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full text-sm">
                                <thead>
                                  <tr className="text-left text-slate-600 dark:text-slate-400">
                                    <th className="pb-2 pr-4">Name</th>
                                    <th className="pb-2 pr-4">Name (AR)</th>
                                    <th className="pb-2 pr-4 text-center">Price modifier</th>
                                    <th className="pb-2 pr-4 text-center">Available</th>
                                    <th className="pb-2 pr-4 text-center">Sort</th>
                                    <th className="pb-2 pr-4 text-center">Actions</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 dark:divide-slate-600">
                                  {group.values.map((v) => (
                                    <tr key={v.id}>
                                      <td className="py-2 pr-4 font-medium text-slate-900 dark:text-white">
                                        {v.name}
                                      </td>
                                      <td className="py-2 pr-4 text-slate-600 dark:text-slate-400" dir="rtl">
                                        {v.name_ar}
                                      </td>
                                      <td className="py-2 pr-4 text-center font-medium">
                                        {v.price_modifier} SAR
                                      </td>
                                      <td className="py-2 pr-4 text-center">
                                        {v.is_available ? (
                                          <span className="text-green-600 dark:text-green-400">Yes</span>
                                        ) : (
                                          <span className="text-slate-500">No</span>
                                        )}
                                      </td>
                                      <td className="py-2 pr-4 text-center">{v.sort_order}</td>
                                      <td className="py-2 pr-4">
                                        <div className="flex items-center justify-center gap-1.5">
                                          <motion.button
                                            type="button"
                                            onClick={() => openEditValueModal(group, v)}
                                            whileHover={{ scale: 1.05 }}
                                            whileTap={{ scale: 0.95 }}
                                            className="p-1.5 text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-900/20 rounded cursor-pointer"
                                            title="Edit value"
                                          >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                            </svg>
                                          </motion.button>
                                          <motion.button
                                            type="button"
                                            onClick={() => openDeleteValueModal(group, v)}
                                            whileHover={{ scale: 1.05 }}
                                            whileTap={{ scale: 0.95 }}
                                            className="p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 rounded cursor-pointer"
                                            title="Delete value"
                                          >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                            </svg>
                                          </motion.button>
                                        </div>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </motion.tr>
                      )}
                    </AnimatePresence>
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {!isLoading && groups.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-700 pt-4">
              <div className="text-sm text-slate-600 dark:text-slate-400">
                Showing <span className="font-semibold text-slate-900 dark:text-white">{startIndex + 1}</span> to{" "}
                <span className="font-semibold text-slate-900 dark:text-white">{Math.min(endIndex, groups.length)}</span>{" "}
                of <span className="font-semibold text-slate-900 dark:text-white">{groups.length}</span> entries
              </div>
              <div className="flex items-center gap-2">
                <motion.button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  whileHover={{ scale: currentPage === 1 ? 1 : 1.05 }}
                  whileTap={{ scale: currentPage === 1 ? 1 : 0.95 }}
                  className={`px-4 py-2 rounded-lg font-medium transition-all ${
                    currentPage === 1
                      ? "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed"
                      : "bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600 border border-slate-300 dark:border-slate-600"
                  }`}
                >
                  Previous
                </motion.button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <motion.button
                      key={page}
                      onClick={() => handlePageChange(page)}
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      className={`w-10 h-10 rounded-lg font-semibold transition-all ${
                        currentPage === page
                          ? "bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 text-white shadow-lg"
                          : "bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600 border border-slate-300 dark:border-slate-600"
                      }`}
                    >
                      {page}
                    </motion.button>
                  ))}
                </div>
                <motion.button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  whileHover={{ scale: currentPage === totalPages ? 1 : 1.05 }}
                  whileTap={{ scale: currentPage === totalPages ? 1 : 0.95 }}
                  className={`px-4 py-2 rounded-lg font-medium transition-all ${
                    currentPage === totalPages
                      ? "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed"
                      : "bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600 border border-slate-300 dark:border-slate-600"
                  }`}
                >
                  Next
                </motion.button>
              </div>
            </div>
          )}
          </>
        )}
      </div>

      {/* Add value modal */}
      <AnimatePresence>
        {showAddValueModal && groupForValue && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                  Add value to &quot;{groupForValue.name}&quot;
                </h3>
                <button
                  type="button"
                  onClick={closeAddValueModal}
                  className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <form onSubmit={handleAddValue} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Name (EN) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={valueForm.name}
                    onChange={handleValueInputChange}
                    className={`w-full px-4 py-3 rounded-xl border ${
                      valueErrors.name ? "border-red-500" : "border-slate-300 dark:border-slate-600"
                    } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none`}
                    placeholder="e.g. Large"
                  />
                  {valueErrors.name && (
                    <p className="text-red-500 text-sm mt-1">{valueErrors.name}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Name (AR) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="name_ar"
                    value={valueForm.name_ar}
                    onChange={handleValueInputChange}
                    className={`w-full px-4 py-3 rounded-xl border ${
                      valueErrors.name_ar ? "border-red-500" : "border-slate-300 dark:border-slate-600"
                    } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none`}
                    placeholder="كبير"
                    dir="rtl"
                  />
                  {valueErrors.name_ar && (
                    <p className="text-red-500 text-sm mt-1">{valueErrors.name_ar}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Price modifier (SAR)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    name="price_modifier"
                    value={valueForm.price_modifier}
                    onChange={handleValueInputChange}
                    className={`w-full px-4 py-3 rounded-xl border ${
                      valueErrors.price_modifier ? "border-red-500" : "border-slate-300 dark:border-slate-600"
                    } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none`}
                    placeholder="0"
                  />
                  {valueErrors.price_modifier && (
                    <p className="text-red-500 text-sm mt-1">{valueErrors.price_modifier}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Sort order <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    name="sort_order"
                    value={valueForm.sort_order}
                    onChange={handleValueInputChange}
                    className={`w-full px-4 py-3 rounded-xl border ${
                      valueErrors.sort_order ? "border-red-500" : "border-slate-300 dark:border-slate-600"
                    } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none`}
                    min={0}
                  />
                  {valueErrors.sort_order && (
                    <p className="text-red-500 text-sm mt-1">{valueErrors.sort_order}</p>
                  )}
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    name="is_available"
                    checked={valueForm.is_available}
                    onChange={handleValueInputChange}
                    className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Available
                  </span>
                </label>
                <div className="flex gap-3 pt-2">
                  <motion.button
                    type="button"
                    onClick={closeAddValueModal}
                    disabled={isAddingValue}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="flex-1 px-4 py-2.5 rounded-xl font-semibold border-2 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </motion.button>
                  <motion.button
                    type="submit"
                    disabled={isAddingValue}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="flex-1 px-4 py-2.5 rounded-xl font-semibold bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 text-white cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isAddingValue ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Adding...
                      </>
                    ) : (
                      "Add value"
                    )}
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit option group modal */}
      <AnimatePresence>
        {showEditModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                Edit option group {groupToEdit ? `"${groupToEdit.name}"` : ""}
              </h3>
              <button
                type="button"
                onClick={closeEditModal}
                disabled={isUpdating}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg cursor-pointer disabled:opacity-50"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            {isLoadingGroup ? (
              <div className="flex items-center justify-center gap-2 py-8">
                <div className="w-8 h-8 border-2 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin" />
                <span className="text-slate-600 dark:text-slate-400">Loading...</span>
              </div>
            ) : (
              <form onSubmit={handleUpdateGroup} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={editForm.name}
                    onChange={handleEditInputChange}
                    className={`w-full px-4 py-3 rounded-xl border ${
                      editErrors.name ? "border-red-500" : "border-slate-300 dark:border-slate-600"
                    } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-cyan-500 focus:outline-none`}
                    placeholder="e.g. Portion Size"
                  />
                  {editErrors.name && (
                    <p className="text-red-500 text-sm mt-1">{editErrors.name}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Sort order <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    name="sort_order"
                    value={editForm.sort_order}
                    onChange={handleEditInputChange}
                    min={0}
                    className={`w-full px-4 py-3 rounded-xl border ${
                      editErrors.sort_order ? "border-red-500" : "border-slate-300 dark:border-slate-600"
                    } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-cyan-500 focus:outline-none`}
                  />
                  {editErrors.sort_order && (
                    <p className="text-red-500 text-sm mt-1">{editErrors.sort_order}</p>
                  )}
                </div>
                <div className="flex items-center gap-6">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      name="is_required"
                      checked={editForm.is_required}
                      onChange={handleEditInputChange}
                      className="w-5 h-5 text-cyan-600 rounded focus:ring-2 focus:ring-cyan-500"
                    />
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Required</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      name="is_active"
                      checked={editForm.is_active}
                      onChange={handleEditInputChange}
                      className="w-5 h-5 text-cyan-600 rounded focus:ring-2 focus:ring-cyan-500"
                    />
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Active</span>
                  </label>
                </div>
                <div className="flex gap-3 pt-2">
                  <motion.button
                    type="button"
                    onClick={closeEditModal}
                    disabled={isUpdating}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="flex-1 px-4 py-2.5 rounded-xl font-semibold border-2 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </motion.button>
                  <motion.button
                    type="submit"
                    disabled={isUpdating}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="flex-1 px-4 py-2.5 rounded-xl font-semibold bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 text-white cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isUpdating ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Updating...
                      </>
                    ) : (
                      "Update group"
                    )}
                  </motion.button>
                </div>
              </form>
            )}
          </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete option group confirmation modal */}
      <AnimatePresence>
        {showDeleteModal && groupToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6"
            >
              <div className="flex justify-center w-12 h-12 mx-auto mb-4 rounded-full bg-red-100 dark:bg-red-900/30">
                <svg className="w-6 h-6 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-center text-slate-900 dark:text-white mb-2">
                Delete option group
              </h3>
              <p className="text-center text-slate-600 dark:text-slate-400 mb-4">
                Are you sure you want to delete &quot;{groupToDelete.name}&quot;? This may affect meals that use this add-on.
              </p>
              <div className="flex gap-3">
                <motion.button
                  type="button"
                  onClick={closeDeleteModal}
                  disabled={isDeleting}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="flex-1 px-4 py-2.5 rounded-xl font-semibold border-2 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </motion.button>
                <motion.button
                  type="button"
                  onClick={handleDeleteGroup}
                  disabled={isDeleting}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="flex-1 px-4 py-2.5 rounded-xl font-semibold bg-red-600 hover:bg-red-700 text-white cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isDeleting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    "Delete"
                  )}
                </motion.button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit option value modal (values section) */}
      <AnimatePresence>
        {showEditValueModal && valueToEdit && groupForEditValue && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                  Edit value &quot;{valueToEdit.name}&quot;
                </h3>
                <button
                  type="button"
                  onClick={closeEditValueModal}
                  disabled={isUpdatingValue}
                  className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <form onSubmit={handleUpdateValue} className="space-y-4">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Group: {groupForEditValue.name}
                </p>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Price modifier (SAR)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={valueEditForm.price_modifier}
                    onChange={(e) =>
                      setValueEditForm((f) => ({
                        ...f,
                        price_modifier: parseFloat(e.target.value) || 0,
                      }))
                    }
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                  />
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={valueEditForm.is_available}
                    onChange={(e) =>
                      setValueEditForm((f) => ({ ...f, is_available: e.target.checked }))
                    }
                    className="w-5 h-5 text-cyan-600 rounded focus:ring-2 focus:ring-cyan-500"
                  />
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Available</span>
                </label>
                <div className="flex gap-3 pt-2">
                  <motion.button
                    type="button"
                    onClick={closeEditValueModal}
                    disabled={isUpdatingValue}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="flex-1 px-4 py-2.5 rounded-xl font-semibold border-2 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </motion.button>
                  <motion.button
                    type="submit"
                    disabled={isUpdatingValue}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="flex-1 px-4 py-2.5 rounded-xl font-semibold bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 text-white cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isUpdatingValue ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Updating...
                      </>
                    ) : (
                      "Update value"
                    )}
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete option value confirmation modal */}
      <AnimatePresence>
        {showDeleteValueModal && valueToDelete && groupForDeleteValue && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6"
            >
              <div className="flex justify-center w-12 h-12 mx-auto mb-4 rounded-full bg-red-100 dark:bg-red-900/30">
                <svg className="w-6 h-6 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-center text-slate-900 dark:text-white mb-2">
                Delete option value
              </h3>
              <p className="text-center text-slate-600 dark:text-slate-400 mb-4">
                Are you sure you want to delete &quot;{valueToDelete.name}&quot; from &quot;{groupForDeleteValue.name}&quot;?
              </p>
              <div className="flex gap-3">
                <motion.button
                  type="button"
                  onClick={closeDeleteValueModal}
                  disabled={isDeletingValue}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="flex-1 px-4 py-2.5 rounded-xl font-semibold border-2 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </motion.button>
                <motion.button
                  type="button"
                  onClick={handleDeleteValue}
                  disabled={isDeletingValue}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="flex-1 px-4 py-2.5 rounded-xl font-semibold bg-red-600 hover:bg-red-700 text-white cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isDeletingValue ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    "Delete"
                  )}
                </motion.button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
