"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect } from "react";
import { apiRequest } from "@/lib/api";
import toast from "react-hot-toast";

interface SubscriptionType {
  id: number;
  name: string;
  duration_days?: number;
}

interface SubscriptionPackage {
  id: number;
  subscription_type_id: number;
  subscription_type: SubscriptionType;
  name: string;
  slug: string;
  price: number;
  description: string;
  contents: number[] | Record<string, number>;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

interface ContentItem {
  key: string;
  value: number;
}

export default function SubscriptionPackagesPage() {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [subscriptionTypes, setSubscriptionTypes] = useState<SubscriptionType[]>([]);
  const [subscriptionPackages, setSubscriptionPackages] = useState<SubscriptionPackage[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [deleteConfirm, setDeleteConfirm] = useState<{ show: boolean; id: number | null; name: string }>({
    show: false,
    id: null,
    name: "",
  });
  const [isDeleting, setIsDeleting] = useState(false);
  const [editModal, setEditModal] = useState<{ show: boolean; id: number | null }>({
    show: false,
    id: null,
  });
  const [isLoadingEdit, setIsLoadingEdit] = useState(false);
  const [editFormData, setEditFormData] = useState({
    price: "",
    description: "",
  });
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [togglingStatusId, setTogglingStatusId] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;
  const [filters, setFilters] = useState({
    subscription_type_id: "",
    is_active: "true",
  });
  const [formData, setFormData] = useState({
    subscription_type_id: "",
    name: "",
    price: "",
    description: "",
    contents: [] as ContentItem[],
    is_active: true,
    sort_order: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingTypes, setIsLoadingTypes] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Fetch subscription types for dropdown
  const fetchSubscriptionTypes = async () => {
    setIsLoadingTypes(true);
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
      } else {
        toast.error(response.message || "Failed to fetch subscription types");
        setSubscriptionTypes([]);
      }
    } catch (error) {
      console.error("Fetch subscription types error:", error);
      toast.error("An error occurred while fetching subscription types");
      setSubscriptionTypes([]);
    } finally {
      setIsLoadingTypes(false);
    }
  };

  useEffect(() => {
    fetchSubscriptionTypes();
  }, []);

  // Fetch subscription packages
  const fetchSubscriptionPackages = async () => {
    setIsLoadingList(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Authentication required. Please login again.");
        setIsLoadingList(false);
        return;
      }

      // Build query params
      const params = new URLSearchParams();
      if (filters.subscription_type_id) {
        params.append("subscription_type_id", filters.subscription_type_id);
      }
      if (filters.is_active) {
        params.append("is_active", filters.is_active);
      }

      const response = await apiRequest<{ subscription_packages: SubscriptionPackage[] }>(
        `/v1/admin/listSubscriptionPackages?${params.toString()}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.code === 200 && (response as any).subscription_packages) {
        setSubscriptionPackages((response as any).subscription_packages);
      } else if (response.code === 404) {
        setSubscriptionPackages([]);
      } else {
        toast.error(response.message || "Failed to fetch subscription packages");
        setSubscriptionPackages([]);
      }
    } catch (error) {
      console.error("Fetch subscription packages error:", error);
      toast.error("An error occurred while fetching subscription packages");
      setSubscriptionPackages([]);
    } finally {
      setIsLoadingList(false);
    }
  };

  useEffect(() => {
    fetchSubscriptionPackages();
  }, [filters]);

  // Fetch single subscription package for editing
  const fetchSubscriptionPackage = async (id: number) => {
    setIsLoadingEdit(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Authentication required. Please login again.");
        return;
      }

      const response = await apiRequest<SubscriptionPackage>(`/v1/admin/getSubscriptionPackage/${id}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.code === 200) {
        // Handle different possible response structures
        const pkg = (response as any).subscription_package || (response as any).data || response;
        setEditFormData({
          price: pkg.price?.toString() || "",
          description: pkg.description || "",
        });
        setEditModal({ show: true, id });
      } else if (response.code === 404) {
        toast.error("Subscription package not found");
        setEditModal({ show: false, id: null });
      } else {
        toast.error(response.message || "Failed to fetch subscription package");
        setEditModal({ show: false, id: null });
      }
    } catch (error) {
      console.error("Fetch subscription package error:", error);
      toast.error("An error occurred while fetching subscription package");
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
    if (!editFormData.price) {
      newErrors.price = "Price is required";
    } else if (Number(editFormData.price) <= 0) {
      newErrors.price = "Price must be greater than 0";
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
        price: Number(editFormData.price),
        description: editFormData.description.trim(),
      };

      const response = await apiRequest(`/v1/admin/updateSubscriptionPackage/${editModal.id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (response.code === 200) {
        toast.success(response.message || "Subscription package updated successfully");
        // Update only the specific item in the list
        setSubscriptionPackages((prev) =>
          prev.map((pkg) =>
            pkg.id === editModal.id
              ? {
                  ...pkg,
                  price: Number(editFormData.price),
                  description: editFormData.description.trim(),
                }
              : pkg
          )
        );
        setEditModal({ show: false, id: null });
        setEditFormData({ price: "", description: "" });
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
        toast.error(response.message || "Failed to update subscription package");
      }
    } catch (error) {
      console.error("Update subscription package error:", error);
      toast.error("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Handle toggle status
  const handleToggleStatus = async (id: number, currentStatus: boolean) => {
    setTogglingStatusId(id);
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Authentication required. Please login again.");
        return;
      }

      const response = await apiRequest(`/v1/admin/toggleSubscriptionPackageStatus/${id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.code === 200) {
        toast.success(response.message || `Package ${currentStatus ? "deactivated" : "activated"} successfully`);
        // Update the status in the list without reloading
        setSubscriptionPackages((prev) =>
          prev.map((pkg) =>
            pkg.id === id ? { ...pkg, is_active: !currentStatus } : pkg
          )
        );
      } else {
        toast.error(response.message || "Failed to toggle package status");
      }
    } catch (error) {
      console.error("Toggle package status error:", error);
      toast.error("An error occurred. Please try again.");
    } finally {
      setTogglingStatusId(null);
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

      const response = await apiRequest(`/v1/admin/deleteSubscriptionPackage/${deleteConfirm.id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.code === 200 || response.code === 204) {
        // For 204 No Content, always use custom message
        const successMessage = response.code === 204 
          ? "Subscription package deleted successfully" 
          : (response.message || "Subscription package deleted successfully");
        toast.success(successMessage);
        // Remove from list without reloading
        setSubscriptionPackages((prev) => prev.filter((pkg) => pkg.id !== deleteConfirm.id));
        setDeleteConfirm({ show: false, id: null, name: "" });
      } else if (response.code === 404) {
        toast.error(response.message || "Subscription package not found. It may have already been deleted.");
        // Remove from list if it doesn't exist
        setSubscriptionPackages((prev) => prev.filter((pkg) => pkg.id !== deleteConfirm.id));
        setDeleteConfirm({ show: false, id: null, name: "" });
      } else {
        toast.error(response.message || "Failed to delete subscription package");
      }
    } catch (error) {
      console.error("Delete subscription package error:", error);
      toast.error("An error occurred. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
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

  const handleContentChange = (index: number, field: "key" | "value", value: string | number) => {
    const newContents = [...formData.contents];
    newContents[index] = {
      ...newContents[index],
      [field]: field === "value" ? Number(value) : value,
    };
    setFormData({
      ...formData,
      contents: newContents,
    });
  };

  const addContentItem = () => {
    setFormData({
      ...formData,
      contents: [...formData.contents, { key: "", value: 0 }],
    });
  };

  const removeContentItem = (index: number) => {
    const newContents = formData.contents.filter((_, i) => i !== index);
    setFormData({
      ...formData,
      contents: newContents,
    });
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.subscription_type_id) {
      newErrors.subscription_type_id = "Subscription Type is required";
    }

    if (!formData.name.trim()) {
      newErrors.name = "Name is required";
    }

    if (!formData.price) {
      newErrors.price = "Price is required";
    } else if (Number(formData.price) <= 0) {
      newErrors.price = "Price must be greater than 0";
    }

    if (!formData.description.trim()) {
      newErrors.description = "Description is required";
    }

    // Validate contents
    if (formData.contents.length === 0) {
      newErrors.contents = "At least one content item is required";
    } else {
      formData.contents.forEach((item, index) => {
        if (!item.key.trim()) {
          newErrors[`content_key_${index}`] = "Content key is required";
        }
        if (item.value <= 0) {
          newErrors[`content_value_${index}`] = "Content value must be greater than 0";
        }
      });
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
      // Convert contents array to object
      const contentsObject: Record<string, number> = {};
      formData.contents.forEach((item) => {
        if (item.key.trim()) {
          contentsObject[item.key.trim()] = item.value;
        }
      });

      const payload = {
        subscription_type_id: Number(formData.subscription_type_id),
        name: formData.name.trim(),
        price: Number(formData.price),
        description: formData.description.trim(),
        contents: contentsObject,
        is_active: formData.is_active,
        sort_order: formData.sort_order ? Number(formData.sort_order) : 0,
      };

      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Authentication required. Please login again.");
        setIsLoading(false);
        return;
      }

      const response = await apiRequest("/v1/admin/createSubscriptionPackage", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (response.code === 201 || response.code === 200) {
        toast.success(response.message || "Subscription package created successfully");
        // Reset form
        setFormData({
          subscription_type_id: "",
          name: "",
          price: "",
          description: "",
          contents: [],
          is_active: true,
          sort_order: "",
        });
        setShowCreateForm(false);
        setErrors({});
        // Refresh list
        fetchSubscriptionPackages();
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
        toast.error(response.message || "Failed to create subscription package");
      }
    } catch (error) {
      console.error("Create subscription package error:", error);
      toast.error("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Pagination calculations
  const totalPages: number = Math.ceil(subscriptionPackages.length / itemsPerPage);
  const startIndex: number = (currentPage - 1) * itemsPerPage;
  const endIndex: number = startIndex + itemsPerPage;
  const paginatedPackages: SubscriptionPackage[] = subscriptionPackages.slice(startIndex, endIndex);

  // Reset to page 1 when subscription packages change
  useEffect(() => {
    setCurrentPage(1);
  }, [subscriptionPackages.length]);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex justify-between items-center mb-8"
      >
        <div>
          <h1 className="text-4xl font-bold text-slate-900 dark:text-white mb-2">Subscription Packages</h1>
          <p className="text-slate-600 dark:text-slate-400">Manage subscription packages and their configurations</p>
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
          {showCreateForm ? "Cancel" : "Create New Package"}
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
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">Create Subscription Package</h2>
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Subscription Type */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Subscription Type <span className="text-red-500">*</span>
                    </label>
                    <select
                      name="subscription_type_id"
                      value={formData.subscription_type_id}
                      onChange={handleChange}
                      disabled={isLoadingTypes}
                      className={`w-full px-4 py-3 bg-white/60 dark:bg-slate-700/60 backdrop-blur-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all ${
                        errors.subscription_type_id
                          ? "border-red-500 focus:border-red-500"
                          : "border-slate-200 dark:border-slate-600 focus:border-blue-500"
                      } ${isLoadingTypes ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                    >
                      <option value="">Select Subscription Type</option>
                      {subscriptionTypes.map((type) => (
                        <option key={type.id} value={type.id}>
                          {type.name}
                        </option>
                      ))}
                    </select>
                    {errors.subscription_type_id && (
                      <p className="mt-1 text-sm text-red-500">{errors.subscription_type_id}</p>
                    )}
                  </div>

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
                      placeholder="e.g., Vegetarian Plan"
                    />
                    {errors.name && <p className="mt-1 text-sm text-red-500">{errors.name}</p>}
                  </div>

                  {/* Price */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Price <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="price"
                      value={formData.price}
                      onChange={handleChange}
                      min="0"
                      step="0.01"
                      className={`w-full px-4 py-3 bg-white/60 dark:bg-slate-700/60 backdrop-blur-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all ${
                        errors.price
                          ? "border-red-500 focus:border-red-500"
                          : "border-slate-200 dark:border-slate-600 focus:border-blue-500"
                      }`}
                      placeholder="e.g., 350.00"
                    />
                    {errors.price && <p className="mt-1 text-sm text-red-500">{errors.price}</p>}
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
                      placeholder="e.g., 2 (optional)"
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
                    placeholder="e.g., All vegetarian meals"
                  />
                  {errors.description && <p className="mt-1 text-sm text-red-500">{errors.description}</p>}
                </div>

                {/* Contents */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Contents <span className="text-red-500">*</span>
                  </label>
                  <div className="space-y-3">
                    {formData.contents.map((item, index) => (
                      <div key={index} className="flex gap-3 items-start">
                        <div className="flex-1">
                          <input
                            type="text"
                            value={item.key}
                            onChange={(e) => handleContentChange(index, "key", e.target.value)}
                            placeholder="e.g., vegetarian_meals"
                            className={`w-full px-4 py-3 bg-white/60 dark:bg-slate-700/60 backdrop-blur-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all ${
                              errors[`content_key_${index}`]
                                ? "border-red-500 focus:border-red-500"
                                : "border-slate-200 dark:border-slate-600 focus:border-blue-500"
                            }`}
                          />
                          {errors[`content_key_${index}`] && (
                            <p className="mt-1 text-sm text-red-500">{errors[`content_key_${index}`]}</p>
                          )}
                        </div>
                        <div className="flex-1">
                          <input
                            type="number"
                            value={item.value}
                            onChange={(e) => handleContentChange(index, "value", e.target.value)}
                            placeholder="e.g., 20"
                            min="1"
                            className={`w-full px-4 py-3 bg-white/60 dark:bg-slate-700/60 backdrop-blur-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all ${
                              errors[`content_value_${index}`]
                                ? "border-red-500 focus:border-red-500"
                                : "border-slate-200 dark:border-slate-600 focus:border-blue-500"
                            }`}
                          />
                          {errors[`content_value_${index}`] && (
                            <p className="mt-1 text-sm text-red-500">{errors[`content_value_${index}`]}</p>
                          )}
                        </div>
                        <motion.button
                          type="button"
                          onClick={() => removeContentItem(index)}
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          className="mt-0 p-3 rounded-xl bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors cursor-pointer"
                          title="Remove"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </motion.button>
                      </div>
                    ))}
                    {errors.contents && <p className="text-sm text-red-500">{errors.contents}</p>}
                    <motion.button
                      type="button"
                      onClick={addContentItem}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className="w-full px-4 py-2 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-400 hover:border-blue-500 hover:text-blue-500 dark:hover:border-blue-400 dark:hover:text-blue-400 transition-all font-semibold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                      Add Content Item
                    </motion.button>
                  </div>
                </div>

                {/* Submit Button */}
                <div className="flex justify-end gap-4">
                  <motion.button
                    type="button"
                    onClick={() => {
                      setShowCreateForm(false);
                      setFormData({
                        subscription_type_id: "",
                        name: "",
                        price: "",
                        description: "",
                        contents: [],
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
                        Create Subscription Package
                      </>
                    )}
                  </motion.button>
                </div>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filters */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="mb-6 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl shadow-lg border border-white/20 dark:border-slate-700/50 p-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Subscription Type Filter */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Filter by Subscription Type
            </label>
            <select
              value={filters.subscription_type_id}
              onChange={(e) => setFilters({ ...filters, subscription_type_id: e.target.value })}
              className="w-full px-4 py-3 bg-white/60 dark:bg-slate-700/60 backdrop-blur-sm border border-slate-200 dark:border-slate-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all cursor-pointer"
            >
              <option value="">All Types</option>
              {subscriptionTypes.map((type) => (
                <option key={type.id} value={type.id.toString()}>
                  {type.name}
                </option>
              ))}
            </select>
          </div>

          {/* Active Status Filter */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Filter by Status
            </label>
            <select
              value={filters.is_active}
              onChange={(e) => setFilters({ ...filters, is_active: e.target.value })}
              className="w-full px-4 py-3 bg-white/60 dark:bg-slate-700/60 backdrop-blur-sm border border-slate-200 dark:border-slate-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all cursor-pointer"
            >
              <option value="true">Active</option>
              <option value="false">Inactive</option>
              <option value="">All</option>
            </select>
          </div>
        </div>
      </motion.div>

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
        ) : subscriptionPackages.length === 0 ? (
          <div className="p-8">
            <div className="text-center py-16">
              <div className="w-16 h-16 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-700 dark:to-slate-600 rounded-2xl flex items-center justify-center mb-4 mx-auto">
                <svg className="w-8 h-8 text-slate-400 dark:text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
              </div>
              <p className="text-slate-500 dark:text-slate-400 font-medium text-lg mb-1">No subscription packages found</p>
              <p className="text-slate-400 dark:text-slate-500 text-sm">Create your first subscription package to get started</p>
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto overflow-y-auto flex-1 min-h-0 relative">
              <div className="inline-block min-w-full align-middle">
                <table className="w-full min-w-[1000px] divide-y divide-slate-200 dark:divide-slate-700">
                  <thead className="bg-gradient-to-r from-slate-50 to-slate-100/50 dark:from-slate-700/50 dark:to-slate-800/50 sticky top-0 z-10">
                    <tr>
                      <th className="px-3 py-2 text-center text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Name
                      </th>
                      <th className="px-3 py-2 text-center text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-nowrap">
                        Subscription Type
                      </th>
                      <th className="px-3 py-2 text-center text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Price
                      </th>
                      <th className="px-3 py-2 text-center text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Description
                      </th>
                      <th className="px-3 py-2 text-center text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Contents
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
                    {paginatedPackages.map((pkg, index) => (
                      <motion.tr
                        key={pkg.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className="hover:bg-slate-50/50 dark:hover:bg-slate-700/30 transition-colors"
                      >
                        <td className="px-3 py-2 whitespace-nowrap">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white">{pkg.name}</div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <div className="text-sm text-slate-600 dark:text-slate-400">{pkg.subscription_type?.name || "N/A"}</div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <div className="text-sm text-slate-600 dark:text-slate-400">{pkg.price.toFixed(2)}</div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="text-sm text-slate-600 dark:text-slate-400 max-w-xs truncate" title={pkg.description}>
                            {pkg.description}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="text-sm text-slate-600 dark:text-slate-400">
                            {Array.isArray(pkg.contents) ? (
                              <span className="px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 rounded text-xs">
                                {pkg.contents.length} items
                              </span>
                            ) : (
                              <span className="px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 rounded text-xs">
                                {Object.keys(pkg.contents).length} items
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <div className="flex items-center justify-center gap-2">
                            <motion.button
                              onClick={() => handleToggleStatus(pkg.id, pkg.is_active)}
                              disabled={togglingStatusId === pkg.id}
                              whileHover={{ scale: togglingStatusId === pkg.id ? 1 : 1.05 }}
                              whileTap={{ scale: togglingStatusId === pkg.id ? 1 : 0.95 }}
                              className={`relative inline-flex items-center h-6 rounded-full w-11 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 ${
                                pkg.is_active
                                  ? "bg-emerald-500 dark:bg-emerald-600"
                                  : "bg-slate-300 dark:bg-slate-600"
                              } ${togglingStatusId === pkg.id ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                              title={pkg.is_active ? "Click to deactivate" : "Click to activate"}
                            >
                              {togglingStatusId === pkg.id ? (
                                <svg
                                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 animate-spin h-4 w-4 text-white"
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
                              ) : (
                                <motion.span
                                  initial={false}
                                  animate={{
                                    x: pkg.is_active ? 20 : 2,
                                  }}
                                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                  className="inline-block w-5 h-5 transform bg-white rounded-full shadow-lg"
                                />
                              )}
                            </motion.button>
                            <span className={`text-xs font-semibold ${
                              pkg.is_active
                                ? "text-emerald-700 dark:text-emerald-400"
                                : "text-slate-500 dark:text-slate-400"
                            }`}>
                              {pkg.is_active ? "Active" : "Inactive"}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <div className="text-sm text-slate-600 dark:text-slate-400">{pkg.sort_order}</div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <motion.button
                              whileHover={{ scale: 1.1 }}
                              whileTap={{ scale: 0.9 }}
                              onClick={() => {
                                fetchSubscriptionPackage(pkg.id);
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
                                  id: pkg.id,
                                  name: pkg.name,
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

            {/* Pagination Controls */}
            {subscriptionPackages.length > 0 && (
              <div className="mt-4 flex items-center justify-between px-4 py-3 bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm border-t border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
                  <span>
                    Showing <span className="font-semibold text-slate-900 dark:text-white">{startIndex + 1}</span> to{" "}
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {Math.min(endIndex, subscriptionPackages.length)}
                    </span>{" "}
                    of <span className="font-semibold text-slate-900 dark:text-white">{subscriptionPackages.length}</span> entries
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
          </>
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
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Edit Subscription Package</h2>
                <button
                  onClick={() => {
                    setEditModal({ show: false, id: null });
                    setEditFormData({ price: "", description: "" });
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
                  {/* Price */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Price <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="price"
                      value={editFormData.price}
                      onChange={(e) => {
                        setEditFormData({ ...editFormData, price: e.target.value });
                        if (editErrors.price) {
                          setEditErrors({ ...editErrors, price: "" });
                        }
                      }}
                      min="0"
                      step="0.01"
                      className={`w-full px-4 py-3 bg-white/60 dark:bg-slate-700/60 backdrop-blur-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all ${
                        editErrors.price
                          ? "border-red-500 focus:border-red-500"
                          : "border-slate-200 dark:border-slate-600 focus:border-blue-500"
                      }`}
                      placeholder="e.g., 450.00"
                    />
                    {editErrors.price && <p className="mt-1 text-sm text-red-500">{editErrors.price}</p>}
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

                  {/* Submit Buttons */}
                  <div className="flex justify-end gap-4 pt-4">
                    <motion.button
                      type="button"
                      onClick={() => {
                        setEditModal({ show: false, id: null });
                        setEditFormData({ price: "", description: "" });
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
                          Update Package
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
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white text-center mb-2">Delete Subscription Package</h3>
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
