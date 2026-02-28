"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect } from "react";
import { apiRequest } from "@/lib/api";
import toast from "react-hot-toast";

interface SubscriptionType {
  id: number;
  name: string;
  duration_days: number;
  pause_count_limit: number;
  max_pause_days: number;
  description: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export default function SubscriptionTypePage() {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [subscriptionTypes, setSubscriptionTypes] = useState<SubscriptionType[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [deleteConfirm, setDeleteConfirm] = useState<{ show: boolean; id: number | null; name: string }>({
    show: false,
    id: null,
    name: "",
  });
  const [editModal, setEditModal] = useState<{ show: boolean; id: number | null }>({
    show: false,
    id: null,
  });
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLoadingEdit, setIsLoadingEdit] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;
  const [formData, setFormData] = useState({
    name: "",
    duration_days: "",
    pause_count_limit: "",
    max_pause_days: "",
    description: "",
    is_active: true,
    sort_order: "",
  });
  const [editFormData, setEditFormData] = useState({
    name: "",
    description: "",
    is_active: true,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});

  // Fetch subscription types
  const fetchSubscriptionTypes = async () => {
    setIsLoadingList(true);
    try {
      const token = localStorage.getItem("token");
      const response = await apiRequest<{ subscription_types: SubscriptionType[] }>(
        "/v1/admin/listSubscriptionTypes?is_active=true",
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.code === 200 && (response as any).subscription_types) {
        setSubscriptionTypes((response as any).subscription_types);
      } else if (response.code === 404) {
        setSubscriptionTypes([]);
      } else {
        toast.error(response.message || "Failed to fetch subscription types");
        setSubscriptionTypes([]);
      }
    } catch (error) {
      console.error("Fetch subscription types error:", error);
      toast.error("An error occurred while fetching subscription types");
      setSubscriptionTypes([]);
    } finally {
      setIsLoadingList(false);
    }
  };

  useEffect(() => {
    fetchSubscriptionTypes();
  }, []);

  // Fetch single subscription type for editing
  const fetchSubscriptionType = async (id: number) => {
    setIsLoadingEdit(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Authentication required. Please login again.");
        return;
      }

      const response = await apiRequest<SubscriptionType>(`/v1/admin/getSubscriptionType/${id}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.code === 200) {
        // Handle different possible response structures
        const type = (response as any).subscription_type || (response as any).data || response;
        setEditFormData({
          name: type.name || "",
          description: type.description || "",
          is_active: type.is_active ?? true,
        });
        setEditModal({ show: true, id });
      } else if (response.code === 404) {
        toast.error("Subscription type not found");
        setEditModal({ show: false, id: null });
      } else {
        toast.error(response.message || "Failed to fetch subscription type");
        setEditModal({ show: false, id: null });
      }
    } catch (error) {
      console.error("Fetch subscription type error:", error);
      toast.error("An error occurred while fetching subscription type");
      setEditModal({ show: false, id: null });
    } finally {
      setIsLoadingEdit(false);
    }
  };

  // Handle update
  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModal.id) return;

    // Validate form
    const newErrors: Record<string, string> = {};
    if (!editFormData.name.trim()) {
      newErrors.name = "Name is required";
    }
    if (!editFormData.description.trim()) {
      newErrors.description = "Description is required";
    }

    setEditErrors(newErrors);
    if (Object.keys(newErrors).length > 0) {
      toast.error("Please fix the errors in the form");
      return;
    }

    setIsLoading(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Authentication required. Please login again.");
        return;
      }

      const payload = {
        name: editFormData.name.trim(),
        description: editFormData.description.trim(),
        is_active: editFormData.is_active,
      };

      const response = await apiRequest(`/v1/admin/updateSubscriptionType/${editModal.id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (response.code === 200) {
        toast.success(response.message || "Subscription type updated successfully");
        // Update only the specific item in the list
        setSubscriptionTypes((prev) =>
          prev.map((type) =>
            type.id === editModal.id
              ? {
                  ...type,
                  name: editFormData.name.trim(),
                  description: editFormData.description.trim(),
                  is_active: editFormData.is_active,
                }
              : type
          )
        );
        setEditModal({ show: false, id: null });
        setEditFormData({ name: "", description: "", is_active: true });
        setEditErrors({});
      } else if (response.code === 422 && response.errors) {
        const errorMessages: string[] = [];
        Object.keys(response.errors).forEach((key) => {
          if (response.errors?.[key]) {
            const fieldErrors = response.errors[key];
            if (Array.isArray(fieldErrors)) {
              fieldErrors.forEach((error) => {
                errorMessages.push(error);
                setEditErrors((prev) => ({
                  ...prev,
                  [key]: error,
                }));
              });
            }
          }
        });
        toast.error(errorMessages.join(", ") || "Validation failed");
      } else {
        toast.error(response.message || "Failed to update subscription type");
      }
    } catch (error) {
      console.error("Update subscription type error:", error);
      toast.error("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Handle delete
  const handleDelete = async () => {
    if (!deleteConfirm.id) return;

    setIsDeleting(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Authentication required. Please login again.");
        return;
      }

      const response = await apiRequest(`/v1/admin/deleteSubscriptionType/${deleteConfirm.id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.code === 200 || response.code === 204) {
        toast.success(response.message || "Subscription type deleted successfully");
        // Remove from list without reloading
        setSubscriptionTypes((prev) => prev.filter((type) => type.id !== deleteConfirm.id));
        setDeleteConfirm({ show: false, id: null, name: "" });
      } else if (response.code === 404) {
        toast.error(response.message || "Subscription type not found. It may have already been deleted.");
        // Remove from list if it doesn't exist
        setSubscriptionTypes((prev) => prev.filter((type) => type.id !== deleteConfirm.id));
        setDeleteConfirm({ show: false, id: null, name: "" });
      } else {
        toast.error(response.message || "Failed to delete subscription type");
      }
    } catch (error) {
      console.error("Delete subscription type error:", error);
      toast.error("An error occurred. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    setFormData({
      ...formData,
      [name]: type === "checkbox" ? (e.target as HTMLInputElement).checked : value,
    });
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors({
        ...errors,
        [name]: "",
      });
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      newErrors.name = "Name is required";
    }

    if (!formData.duration_days) {
      newErrors.duration_days = "Duration days is required";
    } else if (Number(formData.duration_days) < 1) {
      newErrors.duration_days = "Duration must be at least 1 day";
    }

    if (!formData.pause_count_limit) {
      newErrors.pause_count_limit = "Pause count limit is required";
    } else if (Number(formData.pause_count_limit) < 0) {
      newErrors.pause_count_limit = "Pause count limit must be 0 or greater";
    }

    if (!formData.max_pause_days) {
      newErrors.max_pause_days = "Max pause days is required";
    } else if (Number(formData.max_pause_days) < 1) {
      newErrors.max_pause_days = "Max pause days must be at least 1";
    }

    if (!formData.description.trim()) {
      newErrors.description = "Description is required";
    }

    if (formData.sort_order && Number(formData.sort_order) < 0) {
      newErrors.sort_order = "Sort order must be 0 or greater";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      toast.error("Please fix the errors in the form");
      return;
    }

    setIsLoading(true);
    setErrors({});

    try {
      const payload = {
        name: formData.name.trim(),
        duration_days: Number(formData.duration_days),
        pause_count_limit: Number(formData.pause_count_limit),
        max_pause_days: Number(formData.max_pause_days),
        description: formData.description.trim(),
        is_active: formData.is_active,
        sort_order: formData.sort_order ? Number(formData.sort_order) : 0,
      };

      const token = localStorage.getItem("token");
      const response = await apiRequest("/v1/admin/createSubscriptionType", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (response.code === 201 || response.code === 200) {
        toast.success(response.message || "Subscription type created successfully");
        // Reset form
        setFormData({
          name: "",
          duration_days: "",
          pause_count_limit: "",
          max_pause_days: "",
          description: "",
          is_active: true,
          sort_order: "",
        });
        setShowCreateForm(false);
        // Refresh list
        fetchSubscriptionTypes();
      } else if (response.code === 422 && response.errors) {
        const errorMessages: string[] = [];
        Object.keys(response.errors).forEach((key) => {
          if (response.errors?.[key]) {
            const fieldErrors = response.errors[key];
            if (Array.isArray(fieldErrors)) {
              fieldErrors.forEach((error) => {
                errorMessages.push(error);
                setErrors((prev) => ({
                  ...prev,
                  [key]: error,
                }));
              });
            }
          }
        });
        toast.error(errorMessages.join(", ") || "Validation failed");
      } else {
        toast.error(response.message || "Failed to create subscription type");
      }
    } catch (error) {
      console.error("Create subscription type error:", error);
      toast.error("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Pagination calculations
  const totalPages: number = Math.ceil(subscriptionTypes.length / itemsPerPage);
  const startIndex: number = (currentPage - 1) * itemsPerPage;
  const endIndex: number = startIndex + itemsPerPage;
  const paginatedTypes: SubscriptionType[] = subscriptionTypes.slice(startIndex, endIndex);

  // Reset to page 1 when subscription types change
  useEffect(() => {
    setCurrentPage(1);
  }, [subscriptionTypes.length]);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex justify-between items-center mb-8"
      >
        <div>
          <h1 className="text-4xl font-bold text-slate-900 dark:text-white mb-2">Subscription Types</h1>
          <p className="text-slate-600 dark:text-slate-400">Manage subscription types and their configurations</p>
        </div>
        <motion.button
          onClick={() => setShowCreateForm(!showCreateForm)}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="bg-gradient-to-r from-blue-500 via-cyan-500 to-teal-500 text-white px-6 py-3 rounded-xl hover:shadow-xl transition-all shadow-lg shadow-blue-500/30 font-semibold flex items-center gap-2 cursor-pointer"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          {showCreateForm ? "Cancel" : "Create New Type"}
        </motion.button>
      </motion.div>

      {/* Create Form */}
      <AnimatePresence>
        {showCreateForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="mb-8"
          >
            <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl shadow-lg border border-white/20 dark:border-slate-700/50 p-8">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">Create Subscription Type</h2>
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Name */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 bg-white/60 dark:bg-slate-700/60 backdrop-blur-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all ${
                        errors.name
                          ? "border-red-500 focus:border-red-500"
                          : "border-slate-200 dark:border-slate-600 focus:border-blue-500"
                      }`}
                      placeholder="e.g., 24-Day Plan"
                    />
                    {errors.name && <p className="mt-1 text-sm text-red-500">{errors.name}</p>}
                  </div>

                  {/* Duration Days */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Duration (Days) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="duration_days"
                      value={formData.duration_days}
                      onChange={handleChange}
                      min="1"
                      className={`w-full px-4 py-3 bg-white/60 dark:bg-slate-700/60 backdrop-blur-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all ${
                        errors.duration_days
                          ? "border-red-500 focus:border-red-500"
                          : "border-slate-200 dark:border-slate-600 focus:border-blue-500"
                      }`}
                      placeholder="e.g., 24"
                    />
                    {errors.duration_days && <p className="mt-1 text-sm text-red-500">{errors.duration_days}</p>}
                  </div>

                  {/* Pause Count Limit */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Pause Count Limit <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="pause_count_limit"
                      value={formData.pause_count_limit}
                      onChange={handleChange}
                      min="0"
                      className={`w-full px-4 py-3 bg-white/60 dark:bg-slate-700/60 backdrop-blur-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all ${
                        errors.pause_count_limit
                          ? "border-red-500 focus:border-red-500"
                          : "border-slate-200 dark:border-slate-600 focus:border-blue-500"
                      }`}
                      placeholder="e.g., 2"
                    />
                    {errors.pause_count_limit && (
                      <p className="mt-1 text-sm text-red-500">{errors.pause_count_limit}</p>
                    )}
                  </div>

                  {/* Max Pause Days */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Max Pause Days <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="max_pause_days"
                      value={formData.max_pause_days}
                      onChange={handleChange}
                      min="1"
                      className={`w-full px-4 py-3 bg-white/60 dark:bg-slate-700/60 backdrop-blur-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all ${
                        errors.max_pause_days
                          ? "border-red-500 focus:border-red-500"
                          : "border-slate-200 dark:border-slate-600 focus:border-blue-500"
                      }`}
                      placeholder="e.g., 10"
                    />
                    {errors.max_pause_days && <p className="mt-1 text-sm text-red-500">{errors.max_pause_days}</p>}
                  </div>

                  {/* Sort Order */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Sort Order
                    </label>
                    <input
                      type="number"
                      name="sort_order"
                      value={formData.sort_order}
                      onChange={handleChange}
                      min="0"
                      className={`w-full px-4 py-3 bg-white/60 dark:bg-slate-700/60 backdrop-blur-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all ${
                        errors.sort_order
                          ? "border-red-500 focus:border-red-500"
                          : "border-slate-200 dark:border-slate-600 focus:border-blue-500"
                      }`}
                      placeholder="e.g., 1 (optional)"
                    />
                    {errors.sort_order && <p className="mt-1 text-sm text-red-500">{errors.sort_order}</p>}
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Leave empty for default ordering</p>
                  </div>

                  {/* Is Active Toggle */}
                  <div className="flex items-center">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        name="is_active"
                        checked={formData.is_active}
                        onChange={handleChange}
                        className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">Active Status</span>
                    </label>
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Description <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    rows={4}
                    className={`w-full px-4 py-3 bg-white/60 dark:bg-slate-700/60 backdrop-blur-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all resize-none ${
                      errors.description
                        ? "border-red-500 focus:border-red-500"
                        : "border-slate-200 dark:border-slate-600 focus:border-blue-500"
                    }`}
                    placeholder="e.g., Our most popular plan"
                  />
                  {errors.description && <p className="mt-1 text-sm text-red-500">{errors.description}</p>}
                </div>

                {/* Submit Button */}
                <div className="flex justify-end gap-4">
                  <motion.button
                    type="button"
                    onClick={() => {
                      setShowCreateForm(false);
                      setFormData({
                        name: "",
                        duration_days: "",
                        pause_count_limit: "",
                        max_pause_days: "",
                        description: "",
                        is_active: true,
                        sort_order: "",
                      });
                      setErrors({});
                    }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="px-6 py-3 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all font-semibold cursor-pointer"
                  >
                    Cancel
                  </motion.button>
                  <motion.button
                    type="submit"
                    disabled={isLoading}
                    whileHover={{ scale: isLoading ? 1 : 1.02 }}
                    whileTap={{ scale: isLoading ? 1 : 0.98 }}
                    className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-500 via-cyan-500 to-teal-500 text-white hover:shadow-xl transition-all shadow-lg shadow-blue-500/30 font-semibold flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isLoading ? (
                      <>
                        <svg
                          className="animate-spin h-5 w-5 text-white"
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                        >
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                          ></circle>
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                          ></path>
                        </svg>
                        Creating...
                      </>
                    ) : (
                      <>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        Create Subscription Type
                      </>
                    )}
                  </motion.button>
                </div>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* List Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl shadow-lg border border-white/20 dark:border-slate-700/50 overflow-hidden"
      >
        {isLoadingList ? (
          <div className="p-8">
            <div className="flex items-center justify-center py-16">
              <svg
                className="animate-spin h-8 w-8 text-blue-500"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
            </div>
          </div>
        ) : subscriptionTypes.length === 0 ? (
          <div className="p-8">
            <div className="text-center py-16">
              <div className="w-16 h-16 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-700 dark:to-slate-600 rounded-2xl flex items-center justify-center mb-4 mx-auto">
                <svg className="w-8 h-8 text-slate-400 dark:text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
              </div>
              <p className="text-slate-500 dark:text-slate-400 font-medium text-lg mb-1">No subscription types found</p>
              <p className="text-slate-400 dark:text-slate-500 text-sm">Create your first subscription type to get started</p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto overflow-y-auto flex-1 min-h-0 relative">
            <div className="inline-block min-w-full align-middle ">
              <table className="w-full min-w-[800px] divide-y divide-slate-200 dark:divide-slate-700">
              <thead className="bg-gradient-to-r from-slate-50 to-slate-100/50 dark:from-slate-700/50 dark:to-slate-800/50 sticky top-0 z-10">
                <tr>
                  <th className="px-3 py-2 text-center text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Name
                  </th>
                  <th className="px-3 py-2 text-center text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Duration
                  </th>
                  <th className="px-3 py-2 text-center text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-nowrap">
                    Pause Limit
                  </th>
                  <th className="px-3 py-2 text-center text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-nowrap">
                    Max Pause Days
                  </th>
                  <th className="px-3 py-2 text-center text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider ">
                    Description
                  </th>
                  <th className="px-3 py-2 text-center text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-3 py-2 text-center text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-nowrap">
                    Sort Order
                  </th>
                  <th className="px-3 py-2 text-center text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white text-center dark:bg-slate-800 divide-y divide-slate-200 dark:divide-slate-700">
                {paginatedTypes.map((type, index) => (
                  <motion.tr
                    key={type.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="hover:bg-slate-50/50 dark:hover:bg-slate-700/30 transition-colors"
                  >
                    <td className="px-3 py-2 whitespace-nowrap">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">{type.name}</div>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <div className="text-sm text-slate-600 dark:text-slate-400">{type.duration_days} days</div>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <div className="text-sm text-slate-600 dark:text-slate-400">{type.pause_count_limit}</div>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <div className="text-sm text-slate-600 dark:text-slate-400">{type.max_pause_days} days</div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="text-sm text-slate-600 dark:text-slate-400 max-w-xs truncate" title={type.description}>
                        {type.description}
                      </div>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                          type.is_active
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400"
                            : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                        }`}
                      >
                        {type.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <div className="text-sm text-slate-600 dark:text-slate-400">{type.sort_order}</div>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <motion.button
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={() => {
                            fetchSubscriptionType(type.id);
                          }}
                          className="p-1.5 rounded-lg bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-colors cursor-pointer"
                          title="Edit"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </motion.button>
                        <motion.button
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={() => {
                            setDeleteConfirm({
                              show: true,
                              id: type.id,
                              name: type.name,
                            });
                          }}
                          className="p-1.5 rounded-lg bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors cursor-pointer"
                          title="Delete"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </motion.button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        )}

        {/* Pagination Controls */}
        {subscriptionTypes.length > 0 && (
          <div className="mt-4 flex items-center justify-between px-4 py-3 bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm border-t border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
              <span>
                Showing <span className="font-semibold text-slate-900 dark:text-white">{startIndex + 1}</span> to{" "}
                <span className="font-semibold text-slate-900 dark:text-white">
                  {Math.min(endIndex, subscriptionTypes.length)}
                </span>{" "}
                of <span className="font-semibold text-slate-900 dark:text-white">{subscriptionTypes.length}</span> entries
              </span>
            </div>
            <div className="flex items-center gap-2">
              <motion.button
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                whileHover={{ scale: currentPage === 1 ? 1 : 1.05 }}
                whileTap={{ scale: currentPage === 1 ? 1 : 0.95 }}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                  currentPage === 1
                    ? "bg-slate-100 dark:bg-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed"
                    : "bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600 border border-slate-200 dark:border-slate-600 cursor-pointer"
                }`}
              >
                Previous
              </motion.button>
              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                  if (
                    page === 1 ||
                    page === totalPages ||
                    (page >= currentPage - 1 && page <= currentPage + 1)
                  ) {
                    return (
                      <motion.button
                        key={page}
                        onClick={() => setCurrentPage(page)}
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        className={`px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                          currentPage === page
                            ? "bg-gradient-to-r from-blue-500 via-cyan-500 to-teal-500 text-white shadow-lg shadow-blue-500/30"
                            : "bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600 border border-slate-200 dark:border-slate-600 cursor-pointer"
                        }`}
                      >
                        {page}
                      </motion.button>
                    );
                  } else if (page === currentPage - 2 || page === currentPage + 2) {
                    return (
                      <span key={page} className="px-2 text-slate-400 dark:text-slate-500">
                        ...
                      </span>
                    );
                  }
                  return null;
                })}
              </div>
              <motion.button
                onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages || totalPages <= 1}
                whileHover={{ scale: currentPage === totalPages || totalPages <= 1 ? 1 : 1.05 }}
                whileTap={{ scale: currentPage === totalPages || totalPages <= 1 ? 1 : 0.95 }}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                  currentPage === totalPages || totalPages <= 1
                    ? "bg-slate-100 dark:bg-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed"
                    : "bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600 border border-slate-200 dark:border-slate-600 cursor-pointer"
                }`}
              >
                Next
              </motion.button>
            </div>
          </div>
        )}
      </motion.div>

      {/* Edit Modal */}
      <AnimatePresence>
        {editModal.show && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => !isLoading && setEditModal({ show: false, id: null })}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white/95 dark:bg-slate-800/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/20 dark:border-slate-700/50 p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Edit Subscription Type</h2>
                <button
                  onClick={() => {
                    setEditModal({ show: false, id: null });
                    setEditFormData({ name: "", description: "", is_active: true });
                    setEditErrors({});
                  }}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {isLoadingEdit ? (
                <div className="flex items-center justify-center py-16">
                  <svg
                    className="animate-spin h-8 w-8 text-blue-500"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                </div>
              ) : (
                <form onSubmit={handleUpdate} className="space-y-6">
                  {/* Name */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={editFormData.name}
                      onChange={(e) => {
                        setEditFormData({ ...editFormData, name: e.target.value });
                        if (editErrors.name) {
                          setEditErrors({ ...editErrors, name: "" });
                        }
                      }}
                      className={`w-full px-4 py-3 bg-white/60 dark:bg-slate-700/60 backdrop-blur-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all ${
                        editErrors.name
                          ? "border-red-500 focus:border-red-500"
                          : "border-slate-200 dark:border-slate-600 focus:border-blue-500"
                      }`}
                      placeholder="e.g., 10-Day Starter Plan"
                    />
                    {editErrors.name && <p className="mt-1 text-sm text-red-500">{editErrors.name}</p>}
                  </div>

                  {/* Description */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Description <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      name="description"
                      value={editFormData.description}
                      onChange={(e) => {
                        setEditFormData({ ...editFormData, description: e.target.value });
                        if (editErrors.description) {
                          setEditErrors({ ...editErrors, description: "" });
                        }
                      }}
                      rows={4}
                      className={`w-full px-4 py-3 bg-white/60 dark:bg-slate-700/60 backdrop-blur-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all resize-none ${
                        editErrors.description
                          ? "border-red-500 focus:border-red-500"
                          : "border-slate-200 dark:border-slate-600 focus:border-blue-500"
                      }`}
                      placeholder="e.g., Updated description"
                    />
                    {editErrors.description && <p className="mt-1 text-sm text-red-500">{editErrors.description}</p>}
                  </div>

                  {/* Is Active Toggle */}
                  <div className="flex items-center">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        name="is_active"
                        checked={editFormData.is_active}
                        onChange={(e) => setEditFormData({ ...editFormData, is_active: e.target.checked })}
                        className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">Active Status</span>
                    </label>
                  </div>

                  {/* Submit Buttons */}
                  <div className="flex justify-end gap-4 pt-4">
                    <motion.button
                      type="button"
                      onClick={() => {
                        setEditModal({ show: false, id: null });
                        setEditFormData({ name: "", description: "", is_active: true });
                        setEditErrors({});
                      }}
                      disabled={isLoading}
                      whileHover={{ scale: isLoading ? 1 : 1.02 }}
                      whileTap={{ scale: isLoading ? 1 : 0.98 }}
                      className="px-6 py-3 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      Cancel
                    </motion.button>
                    <motion.button
                      type="submit"
                      disabled={isLoading}
                      whileHover={{ scale: isLoading ? 1 : 1.02 }}
                      whileTap={{ scale: isLoading ? 1 : 0.98 }}
                      className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-500 via-cyan-500 to-teal-500 text-white hover:shadow-xl transition-all shadow-lg shadow-blue-500/30 font-semibold flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {isLoading ? (
                        <>
                          <svg
                            className="animate-spin h-5 w-5 text-white"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                          >
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path
                              className="opacity-75"
                              fill="currentColor"
                              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            ></path>
                          </svg>
                          Updating...
                        </>
                      ) : (
                        <>
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          Update Subscription Type
                        </>
                      )}
                    </motion.button>
                  </div>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirm.show && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => !isDeleting && setDeleteConfirm({ show: false, id: null, name: "" })}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white/95 dark:bg-slate-800/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/20 dark:border-slate-700/50 p-8 max-w-md w-full"
            >
              <div className="flex items-center justify-center w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full mb-6 mx-auto">
                <svg className="w-8 h-8 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white text-center mb-2">Delete Subscription Type</h3>
              <p className="text-slate-600 dark:text-slate-400 text-center mb-6">
                Are you sure you want to delete <span className="font-semibold text-slate-900 dark:text-white">&quot;{deleteConfirm.name}&quot;</span>? This action cannot be undone.
              </p>
              <div className="flex gap-4">
                <motion.button
                  onClick={() => setDeleteConfirm({ show: false, id: null, name: "" })}
                  disabled={isDeleting}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="flex-1 px-6 py-3 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  Cancel
                </motion.button>
                <motion.button
                  onClick={handleDelete}
                  disabled={isDeleting}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="flex-1 px-6 py-3 rounded-xl bg-gradient-to-r from-red-500 to-red-600 text-white hover:shadow-xl transition-all shadow-lg shadow-red-500/30 font-semibold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isDeleting ? (
                    <>
                      <svg
                        className="animate-spin h-5 w-5 text-white"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        ></path>
                      </svg>
                      Deleting...
                    </>
                  ) : (
                    <>
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                      
                      Delete
                    </>
                  )}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
