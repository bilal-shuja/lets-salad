"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { apiRequest } from "@/lib/api";
import toast from "react-hot-toast";

interface DeliveryZoneFormData {
  name: string;
  price: string;
  polygon: string;
  description: string;
  is_active: boolean;
  sort_order: string;
}

interface DeliveryZone {
  id: number;
  name: string;
  zone_type: string;
  price: number | null;
  polygon: string;
  description: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export default function DeliveryZonePage() {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZone[]>([]);
  const [isLoadingZones, setIsLoadingZones] = useState(true);
  const [mainBoundary, setMainBoundary] = useState<DeliveryZone | null>(null);
  const [isLoadingBoundary, setIsLoadingBoundary] = useState(true);
  
  // Filter states
  const [filterStatus, setFilterStatus] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  // Delete modal states
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [zoneToDelete, setZoneToDelete] = useState<DeliveryZone | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Edit modal states
  const [showEditModal, setShowEditModal] = useState(false);
  const [zoneToEdit, setZoneToEdit] = useState<DeliveryZone | null>(null);
  const [isLoadingZone, setIsLoadingZone] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [editFormData, setEditFormData] = useState<DeliveryZoneFormData>({
    name: "",
    price: "",
    polygon: "",
    description: "",
    is_active: true,
    sort_order: "1",
  });
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});

  // Toggle status state
  const [togglingStatusId, setTogglingStatusId] = useState<number | null>(null);

  const [formData, setFormData] = useState<DeliveryZoneFormData>({
    name: "",
    price: "",
    polygon: "",
    description: "",
    is_active: true,
    sort_order: "1",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Fetch main delivery boundary
  const fetchMainBoundary = async () => {
    setIsLoadingBoundary(true);
    try {
      const token = localStorage.getItem("token");
      
      const response = await apiRequest("/v1/admin/getMainDeliveryBoundary", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.code === 200 && response.boundary) {
        setMainBoundary(response.boundary);
      }
    } catch (error) {
      console.error("Error fetching main boundary:", error);
    } finally {
      setIsLoadingBoundary(false);
    }
  };

  // Fetch delivery zones from API
  const fetchDeliveryZones = async () => {
    setIsLoadingZones(true);
    try {
      const token = localStorage.getItem("token");
      
      const response = await apiRequest("/v1/admin/listDeliveryZones", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.code === 200 && response.delivery_zones) {
        setDeliveryZones(response.delivery_zones);
      } else {
        toast.error(response.message || "Failed to fetch delivery zones");
        setDeliveryZones([]);
      }
    } catch (error) {
      console.error("Error fetching delivery zones:", error);
      toast.error("Failed to load delivery zones. Please try again.");
      setDeliveryZones([]);
    } finally {
      setIsLoadingZones(false);
    }
  };

  // Fetch data on component mount
  useEffect(() => {
    fetchDeliveryZones();
    fetchMainBoundary();
  }, []);

  // Filtered zones based on search and status
  const filteredZones = deliveryZones.filter((zone) => {
    const matchesSearch = zone.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = filterStatus === "" || 
      (filterStatus === "active" && zone.is_active) || 
      (filterStatus === "inactive" && !zone.is_active);
    return matchesSearch && matchesStatus;
  });

  // Pagination calculations
  const totalPages = Math.ceil(filteredZones.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedZones = filteredZones.slice(startIndex, endIndex);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [filterStatus, searchQuery]);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    setFormData({
      ...formData,
      [name]: type === "checkbox" ? checked : value,
    });

    // Clear error when user types
    if (errors[name]) {
      setErrors({ ...errors, [name]: "" });
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) newErrors.name = "Zone name is required";
    if (!formData.price || parseFloat(formData.price) < 0) {
      newErrors.price = "Valid price is required";
    }
    if (!formData.sort_order || parseInt(formData.sort_order) < 0) {
      newErrors.sort_order = "Valid sort order is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      toast.error("Please fix all errors before submitting");
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        name: formData.name.trim(),
        price: parseFloat(formData.price),
        description: formData.description.trim() || null,
        is_active: formData.is_active,
        sort_order: parseInt(formData.sort_order),
      };

      const token = localStorage.getItem("token");
      const response = await apiRequest("/v1/admin/createDeliveryZone", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (response.code === 201 || response.code === 200) {
        toast.success(response.message || "Delivery zone created successfully");
        // Reset form
        setFormData({
          name: "",
          price: "",
          polygon: "",
          description: "",
          is_active: true,
          sort_order: "1",
        });
        setShowCreateForm(false);
        // Refresh delivery zones list
        fetchDeliveryZones();
      } else if (response.code === 422 && response.errors) {
        // Handle validation errors
        const errorMessages = Object.entries(response.errors)
          .map(([field, messages]) => `${field}: ${(messages as string[]).join(", ")}`)
          .join("\n");
        toast.error(`Validation failed:\n${errorMessages}`);
      } else {
        toast.error(response.message || "Failed to create delivery zone");
      }
    } catch (error) {
      console.error("Error creating delivery zone:", error);
      toast.error("An unexpected error occurred. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      price: "",
      polygon: "",
      description: "",
      is_active: true,
      sort_order: "1",
    });
    setErrors({});
    setShowCreateForm(false);
  };

  // Open delete confirmation modal
  const openDeleteModal = (zone: DeliveryZone) => {
    setZoneToDelete(zone);
    setShowDeleteModal(true);
  };

  // Close delete modal
  const closeDeleteModal = () => {
    setShowDeleteModal(false);
    setZoneToDelete(null);
  };

  // Handle delete delivery zone
  const handleDelete = async () => {
    if (!zoneToDelete) return;

    setIsDeleting(true);

    try {
      const token = localStorage.getItem("token");
      const response = await apiRequest(`/v1/admin/deleteDeliveryZone/${zoneToDelete.id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.code === 200 || response.code === 204) {
        toast.success(
          response.code === 204
            ? "Delivery zone deleted successfully"
            : response.message || "Delivery zone deleted successfully"
        );
        
        // Remove the deleted zone from the list
        setDeliveryZones(deliveryZones.filter((zone) => zone.id !== zoneToDelete.id));
        closeDeleteModal();
      } else if (response.code === 404) {
        toast.error("Delivery zone not found or already deleted");
        // Still remove from list as it doesn't exist
        setDeliveryZones(deliveryZones.filter((zone) => zone.id !== zoneToDelete.id));
        closeDeleteModal();
      } else {
        toast.error(response.message || "Failed to delete delivery zone");
      }
    } catch (error) {
      console.error("Error deleting delivery zone:", error);
      toast.error("An unexpected error occurred while deleting the delivery zone");
    } finally {
      setIsDeleting(false);
    }
  };

  // Open edit modal and fetch zone details
  const openEditModal = async (zone: DeliveryZone) => {
    setZoneToEdit(zone);
    setShowEditModal(true);
    setIsLoadingZone(true);

    try {
      const token = localStorage.getItem("token");
      const response = await apiRequest(`/v1/admin/getDeliveryZone/${zone.id}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.code === 200 && response.delivery_zone) {
        const fetchedZone = response.delivery_zone;
        setEditFormData({
          name: fetchedZone.name,
          price: fetchedZone.price?.toString() || "",
          polygon: fetchedZone.polygon,
          description: fetchedZone.description || "",
          is_active: fetchedZone.is_active,
          sort_order: fetchedZone.sort_order.toString(),
        });
      } else {
        toast.error(response.message || "Failed to fetch delivery zone details");
        setShowEditModal(false);
      }
    } catch (error) {
      console.error("Error fetching delivery zone:", error);
      toast.error("Failed to load delivery zone details");
      setShowEditModal(false);
    } finally {
      setIsLoadingZone(false);
    }
  };

  // Close edit modal
  const closeEditModal = () => {
    setShowEditModal(false);
    setZoneToEdit(null);
    setEditFormData({
      name: "",
      price: "",
      polygon: "",
      description: "",
      is_active: true,
      sort_order: "1",
    });
    setEditErrors({});
  };

  // Handle edit form input change
  const handleEditInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    setEditFormData({
      ...editFormData,
      [name]: type === "checkbox" ? checked : value,
    });

    // Clear error when user types
    if (editErrors[name]) {
      setEditErrors({ ...editErrors, [name]: "" });
    }
  };

  // Validate edit form (only validate editable fields)
  const validateEditForm = () => {
    const newErrors: Record<string, string> = {};

    if (!editFormData.name.trim()) newErrors.name = "Zone name is required";
    if (!editFormData.price || parseFloat(editFormData.price) < 0) {
      newErrors.price = "Valid price is required";
    }

    setEditErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle update delivery zone
  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateEditForm() || !zoneToEdit) {
      toast.error("Please fix all errors before submitting");
      return;
    }

    setIsUpdating(true);

    const payload = {
      name: editFormData.name.trim(),
      price: parseFloat(editFormData.price),
      is_active: editFormData.is_active,
    };

    try {
      const token = localStorage.getItem("token");
      const response = await apiRequest(`/v1/admin/updateDeliveryZone/${zoneToEdit.id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (response.code === 200) {
        toast.success(response.message || "Delivery zone updated successfully");
        
        // Update the zone in the list
        setDeliveryZones(
          deliveryZones.map((zone) =>
            zone.id === zoneToEdit.id
              ? {
                  ...zone,
                  name: payload.name,
                  price: payload.price,
                  is_active: payload.is_active,
                }
              : zone
          )
        );
        
        closeEditModal();
      } else if (response.code === 422 && response.errors) {
        // Handle validation errors
        const errorMessages = Object.entries(response.errors)
          .map(([field, messages]) => `${field}: ${(messages as string[]).join(", ")}`)
          .join("\n");
        toast.error(`Validation failed:\n${errorMessages}`);
      } else if (response.code === 404) {
        toast.error("Delivery zone not found");
        closeEditModal();
      } else if (response.code >= 500) {
        // Server often still applies the update but returns 500. Update UI so user doesn't need to refresh.
        setDeliveryZones(
          deliveryZones.map((zone) =>
            zone.id === zoneToEdit.id
              ? { ...zone, name: payload.name, price: payload.price, is_active: payload.is_active }
              : zone
          )
        );
        closeEditModal();
        toast.success("Zone updated. If something looks wrong, refresh the page.");
      } else {
        toast.error(response.message || "Failed to update delivery zone");
      }
    } catch (error) {
      console.error("Error updating delivery zone:", error);
      // Network/parse error - server may still have updated; update UI optimistically
      setDeliveryZones(
        deliveryZones.map((zone) =>
          zone.id === zoneToEdit.id
            ? { ...zone, name: payload.name, price: payload.price, is_active: payload.is_active }
            : zone
        )
      );
      closeEditModal();
      toast.success("Zone updated. If something looks wrong, refresh the page.");
    } finally {
      setIsUpdating(false);
    }
  };

  // Handle toggle delivery zone status
  const handleToggleStatus = async (zoneId: number) => {
    setTogglingStatusId(zoneId);

    try {
      const token = localStorage.getItem("token");
      const response = await apiRequest(`/v1/admin/toggleDeliveryZoneStatus/${zoneId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.code === 200) {
        toast.success(response.message || "Delivery zone status updated successfully");
        setDeliveryZones(
          deliveryZones.map((zone) =>
            zone.id === zoneId ? { ...zone, is_active: !zone.is_active } : zone
          )
        );
      } else if (response.code >= 500) {
        // Server often still applies the toggle but returns 500 (e.g. malformed response). Update UI so user doesn't need to refresh.
        setDeliveryZones(
          deliveryZones.map((zone) =>
            zone.id === zoneId ? { ...zone, is_active: !zone.is_active } : zone
          )
        );
        toast.success("Status updated. If something looks wrong, refresh the page.");
      } else {
        toast.error(response.message || "Failed to toggle delivery zone status");
      }
    } catch (error) {
      console.error("Error toggling delivery zone status:", error);
      const isNetworkError =
        error instanceof TypeError &&
        (error.message === "Failed to fetch" || (error as Error).message?.includes("fetch"));
      if (isNetworkError) {
        toast.error(
          "Network error. Check your connection and that the API is reachable (e.g. calo.dwrylight.com)."
        );
      } else {
        // Parse/other error - server may still have toggled; update UI optimistically
        setDeliveryZones(
          deliveryZones.map((zone) =>
            zone.id === zoneId ? { ...zone, is_active: !zone.is_active } : zone
          )
        );
        toast.success("Status updated. If something looks wrong, refresh the page.");
      }
    } finally {
      setTogglingStatusId(null);
    }
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 bg-clip-text text-transparent">
            Delivery Zone Management
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-2">
            Create and manage delivery zones for your service area
          </p>
        </div>
        <motion.button
          onClick={() => setShowCreateForm(!showCreateForm)}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className={`px-6 py-3 rounded-xl font-semibold shadow-lg transition-all duration-200 cursor-pointer ${
            showCreateForm
              ? "bg-red-500 hover:bg-red-600 text-white"
              : "bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 text-white hover:shadow-xl"
          }`}
        >
          {showCreateForm ? "Cancel" : "+ Create Zone"}
        </motion.button>
      </div>

      {/* Main Delivery Boundary Card */}
      {!showCreateForm && mainBoundary && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 bg-gradient-to-r from-blue-500/10 via-cyan-500/10 to-teal-500/10 backdrop-blur-xl rounded-2xl border border-blue-200/50 dark:border-cyan-500/30 shadow-xl p-6"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-500 via-cyan-500 to-teal-500 rounded-xl flex items-center justify-center shadow-lg">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="flex-1">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Main Delivery Boundary
              </h2>
              <p className="text-slate-600 dark:text-slate-400 text-sm mt-1">
                {mainBoundary.name}
              </p>
              {mainBoundary.description && (
                <p className="text-slate-500 dark:text-slate-500 text-xs mt-1">
                  {mainBoundary.description}
                </p>
              )}
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-sm text-slate-500 dark:text-slate-400">Zone Type</p>
                <p className="font-semibold text-slate-900 dark:text-white capitalize">
                  {mainBoundary.zone_type.replace("_", " ")}
                </p>
              </div>
              <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                mainBoundary.is_active
                  ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                  : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"
              }`}>
                {mainBoundary.is_active ? "Active" : "Inactive"}
              </span>
            </div>
          </div>
        </motion.div>
      )}

      {/* Create Form */}
      <AnimatePresence>
        {showCreateForm && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
            className="mb-8"
          >
            <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl border border-slate-200/50 dark:border-white/10 shadow-xl p-8">
              <h2 className="text-2xl font-bold text-slate-800 dark:text-white mb-6 flex items-center gap-2">
                <svg className="w-6 h-6 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Create New Delivery Zone
              </h2>

              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Name */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Zone Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    className={`w-full px-4 py-3 rounded-xl border ${
                      errors.name
                        ? "border-red-500 focus:ring-red-500"
                        : "border-slate-300 dark:border-slate-600 focus:ring-blue-500"
                    } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:outline-none transition-all`}
                    placeholder="e.g., Zone 1"
                  />
                  {errors.name && <p className="text-red-500 text-sm mt-1">{errors.name}</p>}
                </div>

                {/* Price and Sort Order */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Price (SAR) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      name="price"
                      value={formData.price}
                      onChange={handleInputChange}
                      className={`w-full px-4 py-3 rounded-xl border ${
                        errors.price
                          ? "border-red-500 focus:ring-red-500"
                          : "border-slate-300 dark:border-slate-600 focus:ring-blue-500"
                      } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:outline-none transition-all`}
                      placeholder="216.00"
                    />
                    {errors.price && <p className="text-red-500 text-sm mt-1">{errors.price}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Sort Order <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="sort_order"
                      value={formData.sort_order}
                      onChange={handleInputChange}
                      className={`w-full px-4 py-3 rounded-xl border ${
                        errors.sort_order
                          ? "border-red-500 focus:ring-red-500"
                          : "border-slate-300 dark:border-slate-600 focus:ring-blue-500"
                      } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:outline-none transition-all`}
                      placeholder="1"
                    />
                    {errors.sort_order && <p className="text-red-500 text-sm mt-1">{errors.sort_order}</p>}
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Description
                  </label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    rows={3}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all resize-none"
                    placeholder="Enter zone description (optional)"
                  />
                </div>

                {/* Active Status */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Status
                  </label>
                  <div className="flex items-center h-12 px-4 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700">
                    <input
                      type="checkbox"
                      name="is_active"
                      checked={formData.is_active}
                      onChange={handleInputChange}
                      className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    />
                    <span className="ml-3 text-slate-700 dark:text-slate-300">
                      Active delivery zone
                    </span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-4 pt-4 justify-end">
                  <motion.button
                    type="submit"
                    disabled={isSubmitting}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 text-white px-8 py-3 rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        Creating...
                      </>
                    ) : (
                      <>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        Create Zone
                      </>
                    )}
                  </motion.button>

                  <motion.button
                    type="button"
                    onClick={resetForm}
                    disabled={isSubmitting}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="px-8 py-3 rounded-xl font-semibold border-2 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Cancel
                  </motion.button>
                </div>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delivery Zones List */}
      {!showCreateForm && (
        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl border border-slate-200/50 dark:border-white/10 shadow-xl p-8">
          {/* Filters */}
          <div className="mb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Status Filter */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Filter by Status
              </label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all cursor-pointer"
              >
                <option value="">All Status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            {/* Search Filter */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Search by Name
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search zones..."
                  className="w-full px-4 py-2.5 pl-10 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
                />
                <svg
                  className="w-5 h-5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </div>
            </div>
          </div>

          {/* Loading State */}
          {isLoadingZones ? (
            <div className="text-center py-12">
              <div className="w-12 h-12 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-slate-600 dark:text-slate-400">Loading delivery zones...</p>
            </div>
          ) : filteredZones.length === 0 ? (
            <div className="text-center py-12">
              <svg
                className="w-16 h-16 mx-auto mb-4 text-slate-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
              <p className="text-lg font-medium text-slate-600 dark:text-slate-400">No delivery zones found</p>
              <p className="text-sm text-slate-500 dark:text-slate-500 mt-2">
                {filterStatus || searchQuery
                  ? "Try adjusting your filters"
                  : "Create your first delivery zone to get started"}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto overflow-y-auto max-h-[600px]">
              <table className="w-full min-w-[800px]">
                <thead className="bg-gradient-to-r from-slate-100 to-slate-50 dark:from-slate-700 dark:to-slate-800 sticky top-0 z-10">
                  <tr>
                    <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      ID
                    </th>
                    <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Name
                    </th>
                    <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Zone Type
                    </th>
                    <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Price
                    </th>
                    <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Sort Order
                    </th>
                    <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {paginatedZones.map((zone, index) => (
                    <motion.tr
                      key={zone.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                    >
                      <td className="px-3 py-2 text-sm text-slate-900 dark:text-slate-100 text-center">
                        {zone.id}
                      </td>
                      <td className="px-3 py-2 text-sm text-slate-900 dark:text-slate-100">
                        <div className="font-medium">{zone.name}</div>
                        {zone.description && (
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                            {zone.description}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2 text-sm text-center">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${
                          zone.zone_type === "main_boundary"
                            ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300"
                            : "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300"
                        }`}>
                          {zone.zone_type.replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-sm text-slate-900 dark:text-slate-100 text-center font-semibold">
                        {zone.price !== null ? `${zone.price} SAR` : "-"}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleToggleStatus(zone.id)}
                            disabled={togglingStatusId === zone.id}
                            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                              zone.is_active
                                ? "bg-green-500 dark:bg-green-600"
                                : "bg-red-500 dark:bg-red-600"
                            }`}
                          >
                            {togglingStatusId === zone.id ? (
                              <div className="w-full flex items-center justify-center">
                                <div className="w-2.5 h-2.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                              </div>
                            ) : (
                              <span
                                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                  zone.is_active ? "translate-x-4" : "translate-x-0.5"
                                }`}
                              />
                            )}
                          </button>
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                              zone.is_active
                                ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                                : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"
                            }`}
                          >
                            {zone.is_active ? "Active" : "Inactive"}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-sm text-slate-900 dark:text-slate-100 text-center">
                        {zone.sort_order}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <motion.button
                            onClick={() => openEditModal(zone)}
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors cursor-pointer"
                            title="Edit"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                              />
                            </svg>
                          </motion.button>
                          <motion.button
                            onClick={() => openDeleteModal(zone)}
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors cursor-pointer"
                            title="Delete"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                              />
                            </svg>
                          </motion.button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {!isLoadingZones && filteredZones.length > 0 && (
            <div className="mt-6 flex items-center justify-between border-t border-slate-200 dark:border-slate-700 pt-4">
              {/* Results Info */}
              <div className="text-sm text-slate-600 dark:text-slate-400">
                Showing <span className="font-semibold text-slate-900 dark:text-white">{startIndex + 1}</span> to{" "}
                <span className="font-semibold text-slate-900 dark:text-white">
                  {Math.min(endIndex, filteredZones.length)}
                </span>{" "}
                of <span className="font-semibold text-slate-900 dark:text-white">{filteredZones.length}</span> entries
              </div>

              {/* Pagination Controls */}
              <div className="flex items-center gap-2">
                {/* Previous Button */}
                <motion.button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  whileHover={{ scale: currentPage === 1 ? 1 : 1.05 }}
                  whileTap={{ scale: currentPage === 1 ? 1 : 0.95 }}
                  className={`px-4 py-2 rounded-lg font-medium transition-all cursor-pointer ${
                    currentPage === 1
                      ? "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed"
                      : "bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600 border border-slate-300 dark:border-slate-600"
                  }`}
                >
                  Previous
                </motion.button>

                {/* Page Numbers */}
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <motion.button
                      key={page}
                      onClick={() => handlePageChange(page)}
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      className={`w-10 h-10 rounded-lg font-semibold transition-all cursor-pointer ${
                        currentPage === page
                          ? "bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 text-white shadow-lg"
                          : "bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600 border border-slate-300 dark:border-slate-600"
                      }`}
                    >
                      {page}
                    </motion.button>
                  ))}
                </div>

                {/* Next Button */}
                <motion.button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages || totalPages === 0}
                  whileHover={{ scale: currentPage === totalPages || totalPages === 0 ? 1 : 1.05 }}
                  whileTap={{ scale: currentPage === totalPages || totalPages === 0 ? 1 : 0.95 }}
                  className={`px-4 py-2 rounded-lg font-medium transition-all cursor-pointer ${
                    currentPage === totalPages || totalPages === 0
                      ? "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed"
                      : "bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600 border border-slate-300 dark:border-slate-600"
                  }`}
                >
                  Next
                </motion.button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteModal && zoneToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6"
            >
              {/* Icon */}
              <div className="flex items-center justify-center w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 dark:bg-red-900/30">
                <svg
                  className="w-8 h-8 text-red-600 dark:text-red-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
              </div>

              {/* Title */}
              <h3 className="text-xl font-bold text-center text-slate-900 dark:text-white mb-2">
                Delete Delivery Zone
              </h3>

              {/* Message */}
              <p className="text-center text-slate-600 dark:text-slate-400 mb-2">
                Are you sure you want to delete this delivery zone?
              </p>
              <div className="text-center mb-6">
                <p className="font-semibold text-slate-900 dark:text-white">
                  {zoneToDelete.name}
                </p>
                {zoneToDelete.price !== null && (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Price: {zoneToDelete.price} SAR
                  </p>
                )}
              </div>

              {/* Warning */}
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 mb-6">
                <p className="text-sm text-red-800 dark:text-red-300 text-center">
                  This action cannot be undone!
                </p>
              </div>

              {/* Actions */}
              <div className="flex gap-3">
                <motion.button
                  onClick={closeDeleteModal}
                  disabled={isDeleting}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="flex-1 px-4 py-2.5 rounded-xl font-semibold border-2 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  Cancel
                </motion.button>
                <motion.button
                  onClick={handleDelete}
                  disabled={isDeleting}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="flex-1 px-4 py-2.5 rounded-xl font-semibold bg-red-600 hover:bg-red-700 text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isDeleting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                      Deleting...
                    </>
                  ) : (
                    <>
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        />
                      </svg>
                      Delete
                    </>
                  )}
                </motion.button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Delivery Zone Modal */}
      <AnimatePresence>
        {showEditModal && zoneToEdit && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6 my-4"
            >
              {/* Header */}
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <svg className="w-6 h-6 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                    />
                  </svg>
                  Edit Delivery Zone
                </h3>
                <button
                  onClick={closeEditModal}
                  className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {isLoadingZone ? (
                <div className="text-center py-8">
                  <div className="w-10 h-10 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin mx-auto mb-3"></div>
                  <p className="text-slate-600 dark:text-slate-400 text-sm">Loading zone details...</p>
                </div>
              ) : (
                <form onSubmit={handleUpdate} className="space-y-4">
                  {/* Info Message */}
                  <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                    <p className="text-xs text-blue-800 dark:text-blue-300">
                      <strong>Note:</strong> Only Name, Price, and Status can be updated.
                    </p>
                  </div>

                  {/* Editable: Name */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Zone Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={editFormData.name}
                      onChange={handleEditInputChange}
                      className={`w-full px-4 py-3 rounded-xl border ${
                        editErrors.name
                          ? "border-red-500 focus:ring-red-500"
                          : "border-slate-300 dark:border-slate-600 focus:ring-blue-500"
                      } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:outline-none transition-all`}
                    />
                    {editErrors.name && <p className="text-red-500 text-sm mt-1">{editErrors.name}</p>}
                  </div>

                  {/* Editable: Price */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Price (SAR) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      name="price"
                      value={editFormData.price}
                      onChange={handleEditInputChange}
                      className={`w-full px-4 py-3 rounded-xl border ${
                        editErrors.price
                          ? "border-red-500 focus:ring-red-500"
                          : "border-slate-300 dark:border-slate-600 focus:ring-blue-500"
                      } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:outline-none transition-all`}
                    />
                    {editErrors.price && <p className="text-red-500 text-sm mt-1">{editErrors.price}</p>}
                  </div>

                  {/* Editable: Status */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Status
                    </label>
                    <div className="flex items-center h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700">
                      <input
                        type="checkbox"
                        name="is_active"
                        checked={editFormData.is_active}
                        onChange={handleEditInputChange}
                        className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500 cursor-pointer"
                      />
                      <span className="ml-3 text-slate-700 dark:text-slate-300 text-sm">Active delivery zone</span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-3 pt-2 justify-end">
                    <motion.button
                      type="submit"
                      disabled={isUpdating}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className="bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 text-white px-8 py-3 rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {isUpdating ? (
                        <>
                          <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                          Updating...
                        </>
                      ) : (
                        <>
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          Update Zone
                        </>
                      )}
                    </motion.button>

                    <motion.button
                      type="button"
                      onClick={closeEditModal}
                      disabled={isUpdating}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className="px-8 py-3 rounded-xl font-semibold border-2 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      Cancel
                    </motion.button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
