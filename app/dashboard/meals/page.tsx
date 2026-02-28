"use client";

import { useState, useEffect, Fragment } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { apiRequest } from "@/lib/api";
import toast from "react-hot-toast";

interface MealFormData {
  name: string;
  name_ar: string;
  category: string;
  description: string;
  description_ar: string;
  image_url: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  price: string;
  is_available: boolean;
  sort_order: string;
}

interface Meal {
  id: number;
  name: string;
  name_ar: string;
  slug: string;
  category: string;
  description: string;
  description_ar: string;
  image_url: string | null;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  price: number;
  is_available: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

interface MealOptionValue {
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

interface MealOptionGroup {
  id: number;
  name: string;
  name_ar: string;
  type: string;
  is_required: boolean;
  sort_order: number;
  is_active: boolean;
  values: MealOptionValue[];
  created_at: string;
  updated_at: string;
}

/** Assigned option group for a meal (from GET/POST /v1/admin/getMealOptions/:id) */
interface MealOptionAssignment {
  id?: number; // option_group id used for DELETE
  assignment_id?: number; // backend assignment id (pivot)
  meal_option_group_id: number;
  is_required: boolean;
  sort_order: number;
}

export default function MealManagementPage() {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [isLoadingMeals, setIsLoadingMeals] = useState(true);
  const [mealCategories, setMealCategories] = useState<{ value: string; label: string }[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  
  // Filter states
  const [filterCategory, setFilterCategory] = useState("");
  const [filterAvailability, setFilterAvailability] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  // Delete modal states
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [mealToDelete, setMealToDelete] = useState<Meal | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Edit modal states
  const [showEditModal, setShowEditModal] = useState(false);
  const [mealToEdit, setMealToEdit] = useState<Meal | null>(null);
  const [isLoadingMeal, setIsLoadingMeal] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [editFormData, setEditFormData] = useState<MealFormData>({
    name: "",
    name_ar: "",
    category: "",
    description: "",
    description_ar: "",
    image_url: "",
    calories: "",
    protein: "",
    carbs: "",
    fat: "",
    price: "",
    is_available: true,
    sort_order: "1",
  });
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});

  // Toggle availability state
  const [togglingAvailabilityId, setTogglingAvailabilityId] = useState<number | null>(null);
  // Expand add-ons row in meal sheet
  const [expandedAddonsMealId, setExpandedAddonsMealId] = useState<number | null>(null);

  const [formData, setFormData] = useState<MealFormData>({
    name: "",
    name_ar: "",
    category: "",
    description: "",
    description_ar: "",
    image_url: "",
    calories: "",
    protein: "",
    carbs: "",
    fat: "",
    price: "",
    is_available: true,
    sort_order: "1",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Meal add-ons (option groups)
  const [optionGroups, setOptionGroups] = useState<MealOptionGroup[]>([]);
  const [isLoadingOptionGroups, setIsLoadingOptionGroups] = useState(false);
  // Assigned option groups per meal (mealId -> assignments)
  const [mealAssignedOptions, setMealAssignedOptions] = useState<Record<number, MealOptionAssignment[]>>({});
  const [loadingMealOptionsId, setLoadingMealOptionsId] = useState<number | null>(null);
  const [assigningToMealId, setAssigningToMealId] = useState<number | null>(null);
  const [deletingMealOption, setDeletingMealOption] = useState<{ mealId: number; optionId: number } | null>(null);
  // Assign add-on form (for expanded meal row)
  const [assignFormGroupId, setAssignFormGroupId] = useState<number | "">("");
  const [assignFormRequired, setAssignFormRequired] = useState(true);
  const [assignFormSortOrder, setAssignFormSortOrder] = useState(1);

  // Fetch meal categories from API
  const fetchMealCategories = async () => {
    setIsLoadingCategories(true);
    try {
      const token = localStorage.getItem("token");
      
      const response = await apiRequest("/v1/admin/getMealCategories", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.code === 200 && response.categories) {
        setMealCategories(response.categories);
      } else {
        toast.error(response.message || "Failed to fetch meal categories");
        // Set default categories as fallback
        setMealCategories([
          { value: "chicken", label: "Chicken" },
          { value: "beef", label: "Beef" },
          { value: "salmon", label: "Salmon" },
          { value: "sandwich", label: "Sandwich" },
          { value: "salad", label: "Salad" },
          { value: "vegetarian", label: "Vegetarian" },
        ]);
      }
    } catch (error) {
      console.error("Error fetching meal categories:", error);
      toast.error("Failed to load meal categories");
      // Set default categories as fallback
      setMealCategories([
        { value: "chicken", label: "Chicken" },
        { value: "beef", label: "Beef" },
        { value: "salmon", label: "Salmon" },
        { value: "sandwich", label: "Sandwich" },
        { value: "salad", label: "Salad" },
        { value: "vegetarian", label: "Vegetarian" },
      ]);
    } finally {
      setIsLoadingCategories(false);
    }
  };

  // Fetch meals from API
  const fetchMeals = async () => {
    setIsLoadingMeals(true);
    try {
      const token = localStorage.getItem("token");
      
      // Build query params
      const params = new URLSearchParams();
      if (filterCategory) params.append("category", filterCategory);
      if (filterAvailability) params.append("is_available", filterAvailability);
      if (searchQuery.trim()) params.append("search", searchQuery.trim());

      const endpoint = `/v1/admin/listMeals${params.toString() ? `?${params.toString()}` : ""}`;
      
      const response = await apiRequest(endpoint, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.code === 200 && response.meals) {
        setMeals(response.meals);
      } else {
        toast.error(response.message || "Failed to fetch meals");
        setMeals([]);
      }
    } catch (error) {
      console.error("Error fetching meals:", error);
      toast.error("Failed to load meals. Please try again.");
      setMeals([]);
    } finally {
      setIsLoadingMeals(false);
    }
  };

  // Fetch meal add-ons (option groups)
  const fetchOptionGroups = async () => {
    setIsLoadingOptionGroups(true);
    try {
      const token = localStorage.getItem("token");
      const response = await apiRequest("/v1/admin/listMealOptionGroups", {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.code === 200 && response.meal_option_groups) {
        setOptionGroups(response.meal_option_groups);
      } else {
        setOptionGroups([]);
      }
    } catch (error) {
      console.error("Error fetching meal option groups:", error);
      setOptionGroups([]);
    } finally {
      setIsLoadingOptionGroups(false);
    }
  };

  // Fetch option assignments for a specific meal (GET /v1/admin/getMealOptions/:mealId)
  const fetchMealOptions = async (mealId: number) => {
    setLoadingMealOptionsId(mealId);
    try {
      const token = localStorage.getItem("token");
      const response = await apiRequest(`/v1/admin/getMealOptions/${mealId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });
      const r = response as {
        options?: {
          assignment_id: number;
          option_group?: { id?: number; is_required?: boolean };
        }[];
      };
      const rawOptions = r.options ?? [];
      const assignments: MealOptionAssignment[] = Array.isArray(rawOptions)
        ? rawOptions
            .filter((opt) => opt.option_group && typeof opt.option_group.id === "number")
            .map((opt, index) => ({
              // use option_group.id as primary id so DELETE path matches v1/admin/meals/:mealId/options/:groupId
              id: opt.option_group!.id as number,
              assignment_id: opt.assignment_id,
              meal_option_group_id: opt.option_group!.id as number,
              is_required: !!opt.option_group?.is_required,
              sort_order: index + 1,
            }))
        : [];
      setMealAssignedOptions((prev) => ({ ...prev, [mealId]: assignments }));
    } catch (error) {
      console.error("Error fetching meal options:", error);
      setMealAssignedOptions((prev) => ({ ...prev, [mealId]: [] }));
    } finally {
      setLoadingMealOptionsId(null);
    }
  };

  // Assign an option group to a meal (POST /v1/admin/meals/:mealId/options)
  const assignOptionToMeal = async (
    mealId: number,
    payload: { meal_option_group_id: number; is_required: boolean; sort_order: number }
  ) => {
    setAssigningToMealId(mealId);
    try {
      const token = localStorage.getItem("token");
      const response = await apiRequest(`/v1/admin/meals/${mealId}/options`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      if (response.code === 200 || response.code === 201) {
        toast.success("Add-on assigned to meal");
        setMealAssignedOptions((prev) => ({
          ...prev,
          [mealId]: [...(prev[mealId] ?? []), payload],
        }));
        await fetchMealOptions(mealId);
      } else {
        toast.error(response.message || "Failed to assign add-on");
      }
    } catch (error) {
      console.error("Error assigning option to meal:", error);
      toast.error("Failed to assign add-on");
    } finally {
      setAssigningToMealId(null);
    }
  };

  // Delete assigned option from meal (DELETE /v1/admin/meals/:mealId/options/:option_group_id)
  const deleteMealOption = async (mealId: number, optionGroupId: number) => {
    setDeletingMealOption({ mealId, optionId: optionGroupId });
    try {
      const token = localStorage.getItem("token");
      const response = await apiRequest(`/v1/admin/meals/${mealId}/options/${optionGroupId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.code === 200 || response.code === 204) {
        toast.success("Add-on removed from meal");
        setMealAssignedOptions((prev) => ({
          ...prev,
          [mealId]: (prev[mealId] ?? []).filter((a) => a.meal_option_group_id !== optionGroupId),
        }));
        await fetchMealOptions(mealId);
      } else {
        toast.error((response as { message?: string }).message || "Failed to remove add-on");
      }
    } catch (error) {
      console.error("Error deleting meal option:", error);
      toast.error("Failed to remove add-on");
    } finally {
      setDeletingMealOption(null);
    }
  };

  // Fetch categories on component mount
  useEffect(() => {
    fetchMealCategories();
  }, []);

  // Fetch meals on component mount and when filters change
  useEffect(() => {
    setCurrentPage(1); // Reset to first page when filters change
    fetchMeals();
  }, [filterCategory, filterAvailability, searchQuery]);

  // Fetch meal add-ons when showing list view
  useEffect(() => {
    if (!showCreateForm) fetchOptionGroups();
  }, [showCreateForm]);

  // When user expands add-ons row, fetch that meal's assigned options
  useEffect(() => {
    if (expandedAddonsMealId != null) fetchMealOptions(expandedAddonsMealId);
  }, [expandedAddonsMealId]);

  // Pagination calculations
  const totalPages = Math.ceil(meals.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedMeals = meals.slice(startIndex, endIndex);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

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

    if (!formData.name.trim()) newErrors.name = "English name is required";
    if (!formData.name_ar.trim()) newErrors.name_ar = "Arabic name is required";
    if (!formData.category) newErrors.category = "Category is required";
    if (!formData.description.trim()) newErrors.description = "English description is required";
    if (!formData.description_ar.trim()) newErrors.description_ar = "Arabic description is required";
    if (!formData.image_url.trim()) {
      newErrors.image_url = "Image URL is required";
    } else if (!/^https?:\/\/.+\.(jpg|jpeg|png|webp|gif)$/i.test(formData.image_url)) {
      newErrors.image_url = "Please enter a valid image URL";
    }
    if (!formData.calories || parseFloat(formData.calories) <= 0) {
      newErrors.calories = "Valid calories value is required";
    }
    if (!formData.protein || parseFloat(formData.protein) < 0) {
      newErrors.protein = "Valid protein value is required";
    }
    if (!formData.carbs || parseFloat(formData.carbs) < 0) {
      newErrors.carbs = "Valid carbs value is required";
    }
    if (!formData.fat || parseFloat(formData.fat) < 0) {
      newErrors.fat = "Valid fat value is required";
    }
    if (!formData.price || parseFloat(formData.price) <= 0) {
      newErrors.price = "Valid price is required";
    }
    if (!formData.sort_order || parseInt(formData.sort_order) < 1) {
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
        name_ar: formData.name_ar.trim(),
        category: formData.category,
        description: formData.description.trim(),
        description_ar: formData.description_ar.trim(),
        image_url: formData.image_url.trim(),
        calories: parseInt(formData.calories),
        protein: parseFloat(formData.protein),
        carbs: parseFloat(formData.carbs),
        fat: parseFloat(formData.fat),
        price: parseFloat(formData.price),
        is_available: formData.is_available,
        sort_order: parseInt(formData.sort_order),
      };

      const token = localStorage.getItem("token");
      const response = await apiRequest("/v1/admin/createMeal", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (response.code === 201) {
        toast.success(response.message || "Meal created successfully");
        // Reset form
        setFormData({
          name: "",
          name_ar: "",
          category: "",
          description: "",
          description_ar: "",
          image_url: "",
          calories: "",
          protein: "",
          carbs: "",
          fat: "",
          price: "",
          is_available: true,
          sort_order: "1",
        });
        setShowCreateForm(false);
        // Refresh meals list
        fetchMeals();
      } else if (response.code === 422 && response.errors) {
        // Handle validation errors
        const errorMessages = Object.entries(response.errors)
          .map(([field, messages]) => `${field}: ${(messages as string[]).join(", ")}`)
          .join("\n");
        toast.error(`Validation failed:\n${errorMessages}`);
      } else {
        toast.error(response.message || "Failed to create meal");
      }
    } catch (error) {
      console.error("Error creating meal:", error);
      toast.error("An unexpected error occurred. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      name_ar: "",
      category: "",
      description: "",
      description_ar: "",
      image_url: "",
      calories: "",
      protein: "",
      carbs: "",
      fat: "",
      price: "",
      is_available: true,
      sort_order: "1",
    });
    setErrors({});
    setShowCreateForm(false);
  };

  // Open delete confirmation modal
  const openDeleteModal = (meal: Meal) => {
    setMealToDelete(meal);
    setShowDeleteModal(true);
  };

  // Close delete modal
  const closeDeleteModal = () => {
    setShowDeleteModal(false);
    setMealToDelete(null);
  };

  // Handle delete meal
  const handleDelete = async () => {
    if (!mealToDelete) return;

    setIsDeleting(true);

    try {
      const token = localStorage.getItem("token");
      const response = await apiRequest(`/v1/admin/deleteMeal/${mealToDelete.id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.code === 200 || response.code === 204) {
        toast.success(
          response.code === 204
            ? "Meal deleted successfully"
            : response.message || "Meal deleted successfully"
        );
        
        // Remove the deleted meal from the list
        setMeals(meals.filter((meal) => meal.id !== mealToDelete.id));
        closeDeleteModal();
      } else if (response.code === 404) {
        toast.error("Meal not found or already deleted");
        // Still remove from list as it doesn't exist
        setMeals(meals.filter((meal) => meal.id !== mealToDelete.id));
        closeDeleteModal();
      } else {
        toast.error(response.message || "Failed to delete meal");
      }
    } catch (error) {
      console.error("Error deleting meal:", error);
      toast.error("An unexpected error occurred while deleting the meal");
    } finally {
      setIsDeleting(false);
    }
  };

  // Open edit modal and fetch meal details
  const openEditModal = async (meal: Meal) => {
    setMealToEdit(meal);
    setShowEditModal(true);
    setIsLoadingMeal(true);

    try {
      const token = localStorage.getItem("token");
      const response = await apiRequest(`/v1/admin/getMeal/${meal.id}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.code === 200 && response.meal) {
        const fetchedMeal = response.meal;
        setEditFormData({
          name: fetchedMeal.name,
          name_ar: fetchedMeal.name_ar,
          category: fetchedMeal.category,
          description: fetchedMeal.description,
          description_ar: fetchedMeal.description_ar,
          image_url: fetchedMeal.image_url || "",
          calories: fetchedMeal.calories.toString(),
          protein: fetchedMeal.protein.toString(),
          carbs: fetchedMeal.carbs.toString(),
          fat: fetchedMeal.fat.toString(),
          price: fetchedMeal.price.toString(),
          is_available: fetchedMeal.is_available,
          sort_order: fetchedMeal.sort_order.toString(),
        });
      } else {
        toast.error(response.message || "Failed to fetch meal details");
        setShowEditModal(false);
      }
    } catch (error) {
      console.error("Error fetching meal:", error);
      toast.error("Failed to load meal details");
      setShowEditModal(false);
    } finally {
      setIsLoadingMeal(false);
    }
  };

  // Close edit modal
  const closeEditModal = () => {
    setShowEditModal(false);
    setMealToEdit(null);
    setEditFormData({
      name: "",
      name_ar: "",
      category: "",
      description: "",
      description_ar: "",
      image_url: "",
      calories: "",
      protein: "",
      carbs: "",
      fat: "",
      price: "",
      is_available: true,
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

    if (!editFormData.name.trim()) newErrors.name = "Name is required";
    if (!editFormData.calories || parseFloat(editFormData.calories) <= 0) {
      newErrors.calories = "Valid calories value is required";
    }

    setEditErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle update meal
  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateEditForm() || !mealToEdit) {
      toast.error("Please fix all errors before submitting");
      return;
    }

    setIsUpdating(true);

    try {
      // Only send the editable fields
      const payload = {
        name: editFormData.name.trim(),
        is_available: editFormData.is_available,
        calories: parseInt(editFormData.calories),
      };

      const token = localStorage.getItem("token");
      const response = await apiRequest(`/v1/admin/updateMeal/${mealToEdit.id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (response.code === 200) {
        toast.success(response.message || "Meal updated successfully");
        
        // Update only the editable fields in the list
        setMeals(
          meals.map((meal) =>
            meal.id === mealToEdit.id
              ? {
                  ...meal,
                  name: payload.name,
                  is_available: payload.is_available,
                  calories: payload.calories,
                }
              : meal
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
        toast.error("Meal not found");
        closeEditModal();
      } else {
        toast.error(response.message || "Failed to update meal");
      }
    } catch (error) {
      console.error("Error updating meal:", error);
      toast.error("An unexpected error occurred. Please try again.");
    } finally {
      setIsUpdating(false);
    }
  };

  // Handle toggle meal availability
  const handleToggleAvailability = async (mealId: number) => {
    setTogglingAvailabilityId(mealId);

    try {
      const token = localStorage.getItem("token");
      const response = await apiRequest(`/v1/admin/toggleMealAvailability/${mealId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.code === 200) {
        toast.success(response.message || "Meal availability updated successfully");
        
        // Toggle the availability in the list
        setMeals(
          meals.map((meal) =>
            meal.id === mealId
              ? { ...meal, is_available: !meal.is_available }
              : meal
          )
        );
      } else {
        toast.error(response.message || "Failed to toggle meal availability");
      }
    } catch (error) {
      console.error("Error toggling meal availability:", error);
      toast.error("An unexpected error occurred");
    } finally {
      setTogglingAvailabilityId(null);
    }
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 bg-clip-text text-transparent">
            Meal Management
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-2">
            Create and manage your delicious meals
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
          {showCreateForm ? "Cancel" : "+ Create Meal"}
        </motion.button>
      </div>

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
                Create New Meal
              </h2>

              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Name Fields */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Name (English) <span className="text-red-500">*</span>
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
                      placeholder="Enter meal name in English"
                    />
                    {errors.name && <p className="text-red-500 text-sm mt-1">{errors.name}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Name (Arabic) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="name_ar"
                      value={formData.name_ar}
                      onChange={handleInputChange}
                      className={`w-full px-4 py-3 rounded-xl border ${
                        errors.name_ar
                          ? "border-red-500 focus:ring-red-500"
                          : "border-slate-300 dark:border-slate-600 focus:ring-blue-500"
                      } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:outline-none transition-all`}
                      placeholder="أدخل اسم الوجبة بالعربية"
                      dir="rtl"
                    />
                    {errors.name_ar && <p className="text-red-500 text-sm mt-1">{errors.name_ar}</p>}
                  </div>
                </div>

                {/* Category */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Category <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                    className={`w-full px-4 py-3 rounded-xl border ${
                      errors.category
                        ? "border-red-500 focus:ring-red-500"
                        : "border-slate-300 dark:border-slate-600 focus:ring-blue-500"
                    } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:outline-none transition-all`}
                  >
                    <option value="">Select a category</option>
                    {mealCategories.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                  {errors.category && <p className="text-red-500 text-sm mt-1">{errors.category}</p>}
                </div>

                {/* Description Fields */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Description (English) <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      name="description"
                      value={formData.description}
                      onChange={handleInputChange}
                      rows={4}
                      className={`w-full px-4 py-3 rounded-xl border ${
                        errors.description
                          ? "border-red-500 focus:ring-red-500"
                          : "border-slate-300 dark:border-slate-600 focus:ring-blue-500"
                      } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:outline-none transition-all resize-none`}
                      placeholder="Enter meal description in English"
                    />
                    {errors.description && <p className="text-red-500 text-sm mt-1">{errors.description}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Description (Arabic) <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      name="description_ar"
                      value={formData.description_ar}
                      onChange={handleInputChange}
                      rows={4}
                      className={`w-full px-4 py-3 rounded-xl border ${
                        errors.description_ar
                          ? "border-red-500 focus:ring-red-500"
                          : "border-slate-300 dark:border-slate-600 focus:ring-blue-500"
                      } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:outline-none transition-all resize-none`}
                      placeholder="أدخل وصف الوجبة بالعربية"
                      dir="rtl"
                    />
                    {errors.description_ar && <p className="text-red-500 text-sm mt-1">{errors.description_ar}</p>}
                  </div>
                </div>

                {/* Image URL */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Image URL <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="url"
                    name="image_url"
                    value={formData.image_url}
                    onChange={handleInputChange}
                    className={`w-full px-4 py-3 rounded-xl border ${
                      errors.image_url
                        ? "border-red-500 focus:ring-red-500"
                        : "border-slate-300 dark:border-slate-600 focus:ring-blue-500"
                    } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:outline-none transition-all`}
                    placeholder="https://example.com/images/meal.jpg"
                  />
                  {errors.image_url && <p className="text-red-500 text-sm mt-1">{errors.image_url}</p>}
                </div>

                {/* Nutritional Information */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Calories <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="calories"
                      value={formData.calories}
                      onChange={handleInputChange}
                      className={`w-full px-4 py-3 rounded-xl border ${
                        errors.calories
                          ? "border-red-500 focus:ring-red-500"
                          : "border-slate-300 dark:border-slate-600 focus:ring-blue-500"
                      } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:outline-none transition-all`}
                      placeholder="320"
                    />
                    {errors.calories && <p className="text-red-500 text-sm mt-1">{errors.calories}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Protein (g) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      name="protein"
                      value={formData.protein}
                      onChange={handleInputChange}
                      className={`w-full px-4 py-3 rounded-xl border ${
                        errors.protein
                          ? "border-red-500 focus:ring-red-500"
                          : "border-slate-300 dark:border-slate-600 focus:ring-blue-500"
                      } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:outline-none transition-all`}
                      placeholder="12.0"
                    />
                    {errors.protein && <p className="text-red-500 text-sm mt-1">{errors.protein}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Carbs (g) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      name="carbs"
                      value={formData.carbs}
                      onChange={handleInputChange}
                      className={`w-full px-4 py-3 rounded-xl border ${
                        errors.carbs
                          ? "border-red-500 focus:ring-red-500"
                          : "border-slate-300 dark:border-slate-600 focus:ring-blue-500"
                      } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:outline-none transition-all`}
                      placeholder="48.0"
                    />
                    {errors.carbs && <p className="text-red-500 text-sm mt-1">{errors.carbs}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Fat (g) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      name="fat"
                      value={formData.fat}
                      onChange={handleInputChange}
                      className={`w-full px-4 py-3 rounded-xl border ${
                        errors.fat
                          ? "border-red-500 focus:ring-red-500"
                          : "border-slate-300 dark:border-slate-600 focus:ring-blue-500"
                      } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:outline-none transition-all`}
                      placeholder="9.5"
                    />
                    {errors.fat && <p className="text-red-500 text-sm mt-1">{errors.fat}</p>}
                  </div>
                </div>

                {/* Price and Sort Order */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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
                      placeholder="40.00"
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

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Availability
                    </label>
                    <div className="flex items-center h-12 px-4 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700">
                      <input
                        type="checkbox"
                        name="is_available"
                        checked={formData.is_available}
                        onChange={handleInputChange}
                        className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                      />
                      <span className="ml-3 text-slate-700 dark:text-slate-300">
                        Available for order
                      </span>
                    </div>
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
                        Create Meal
                      </>
                    )}
                  </motion.button>

                  <motion.button
                    type="button"
                    onClick={resetForm}
                    disabled={isSubmitting}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="px-8 py-3 rounded-xl font-semibold border-2 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Cancel
                  </motion.button>
                </div>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Meals List */}
      {!showCreateForm && (
        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl border border-slate-200/50 dark:border-white/10 shadow-xl p-8">
          {/* Filters */}
          <div className="mb-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Category Filter */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Filter by Category
              </label>
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
              >
                <option value="">All Categories</option>
                {mealCategories.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Availability Filter */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Filter by Availability
              </label>
              <select
                value={filterAvailability}
                onChange={(e) => setFilterAvailability(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
              >
                <option value="">All Status</option>
                <option value="true">Available</option>
                <option value="false">Unavailable</option>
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
                  placeholder="Search meals..."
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
          {isLoadingMeals ? (
            <div className="text-center py-12">
              <div className="w-12 h-12 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-slate-600 dark:text-slate-400">Loading meals...</p>
            </div>
          ) : meals.length === 0 ? (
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
                  d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
                />
              </svg>
              <p className="text-lg font-medium text-slate-600 dark:text-slate-400">No meals found</p>
              <p className="text-sm text-slate-500 dark:text-slate-500 mt-2">
                {filterCategory || filterAvailability || searchQuery
                  ? "Try adjusting your filters"
                  : "Create your first meal to get started"}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto overflow-y-auto max-h-[600px]">
              <table className="w-full min-w-[1200px]">
                <thead className="bg-gradient-to-r from-slate-100 to-slate-50 dark:from-slate-700 dark:to-slate-800 sticky top-0 z-10">
                  <tr>
                    <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      ID
                    </th>
                    <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Name
                    </th>
                    <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Category
                    </th>
                    <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Calories
                    </th>
                    <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Protein
                    </th>
                    <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Carbs
                    </th>
                    <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Fat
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
                      Add-ons
                    </th>
                    <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {paginatedMeals.map((meal, index) => (
                    <Fragment key={meal.id}>
                    <motion.tr
                      key={meal.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                    >
                      <td className="px-3 py-2 text-sm text-slate-900 dark:text-slate-100 text-center">
                        {meal.id}
                      </td>
                      <td className="px-3 py-2 text-sm text-slate-900 dark:text-slate-100">
                        <div className="font-medium">{meal.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400" dir="rtl">
                          {meal.name_ar}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-sm text-center">
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300 capitalize">
                          {meal.category}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-sm text-slate-900 dark:text-slate-100 text-center">
                        {meal.calories}
                      </td>
                      <td className="px-3 py-2 text-sm text-slate-900 dark:text-slate-100 text-center">
                        {meal.protein}g
                      </td>
                      <td className="px-3 py-2 text-sm text-slate-900 dark:text-slate-100 text-center">
                        {meal.carbs}g
                      </td>
                      <td className="px-3 py-2 text-sm text-slate-900 dark:text-slate-100 text-center">
                        {meal.fat}g
                      </td>
                      <td className="px-3 py-2 text-sm text-slate-900 dark:text-slate-100 text-center font-semibold">
                        {meal.price} SAR
                      </td>
                      <td className="px-3 py-2 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleToggleAvailability(meal.id)}
                            disabled={togglingAvailabilityId === meal.id}
                            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                              meal.is_available
                                ? "bg-green-500 dark:bg-green-600"
                                : "bg-red-500 dark:bg-red-600"
                            }`}
                          >
                            {togglingAvailabilityId === meal.id ? (
                              <div className="w-full flex items-center justify-center">
                                <div className="w-2.5 h-2.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                              </div>
                            ) : (
                              <>
                                <span
                                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                    meal.is_available ? "translate-x-4" : "translate-x-0.5"
                                  }`}
                                />
                              </>
                            )}
                          </button>
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                              meal.is_available
                                ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                                : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"
                            }`}
                          >
                            {meal.is_available ? "Available" : "Unavailable"}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-sm text-slate-900 dark:text-slate-100 text-center">
                        {meal.sort_order}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <motion.button
                          onClick={() => setExpandedAddonsMealId((id) => (id === meal.id ? null : meal.id))}
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            expandedAddonsMealId === meal.id
                              ? "bg-cyan-600 text-white"
                              : "text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-900/20 hover:bg-cyan-100 dark:hover:bg-cyan-900/30 border border-cyan-200/60 dark:border-cyan-700/50"
                          }`}
                          title={expandedAddonsMealId === meal.id ? "Hide add-ons" : "View add-ons"}
                        >
                          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16m-7 6h7" />
                          </svg>
                          <span>{expandedAddonsMealId === meal.id ? "Hide" : "Add-ons"}</span>
                        </motion.button>
                      </td>
                      <td className="px-3 py-2 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <motion.button
                            onClick={() => openEditModal(meal)}
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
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
                            onClick={() => openDeleteModal(meal)}
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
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
                    {expandedAddonsMealId === meal.id && (
                      <tr className="bg-slate-50 dark:bg-slate-800/50">
                        <td colSpan={12} className="px-4 py-4 border-t border-slate-200 dark:border-slate-600">
                          <div className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">
                            Meal Add-ons
                          </div>
                          
                              {/* Assign add-on form */}
                              {isLoadingOptionGroups ? (
                            <div className="flex items-center gap-2 py-2 mb-4">
                              <div className="w-4 h-4 border-2 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin" />
                              <span className="text-slate-500 dark:text-slate-400 text-sm">Loading add-on groups...</span>
                            </div>
                          ) : optionGroups.length === 0 ? (
                            <p className="text-slate-500 dark:text-slate-400 text-sm mb-4">
                              No add-on groups yet. Create them in <span className="font-medium text-cyan-600 dark:text-cyan-400">Meal Add-ons</span>.
                            </p>
                          ) : (
                            <div className="mb-4 p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-600">
                              <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-2">
                                Assign add-on to this meal
                              </div>
                              <div className="flex flex-wrap items-end gap-3">
                                <div className="min-w-[180px]">
                                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Add-on group</label>
                                  <select
                                    value={assignFormGroupId === "" ? "" : assignFormGroupId}
                                    onChange={(e) => setAssignFormGroupId(e.target.value === "" ? "" : Number(e.target.value))}
                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                                  >
                                    <option value="">Select group</option>
                                    {optionGroups
                                      .filter((g) => !(mealAssignedOptions[meal.id] ?? []).some((a) => a.meal_option_group_id === g.id))
                                      .map((g) => (
                                        <option key={g.id} value={g.id}>
                                          {g.name}
                                        </option>
                                      ))}
                                  </select>
                                </div>
                                <label className="flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={assignFormRequired}
                                    onChange={(e) => setAssignFormRequired(e.target.checked)}
                                    className="rounded border-slate-300 dark:border-slate-600 text-cyan-600 focus:ring-cyan-500"
                                  />
                                  <span className="text-sm text-slate-700 dark:text-slate-300">Required</span>
                                </label>
                                <div className="w-20">
                                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Sort order</label>
                                  <input
                                    type="number"
                                    min={0}
                                    value={assignFormSortOrder}
                                    onChange={(e) => setAssignFormSortOrder(Number(e.target.value) || 0)}
                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                                  />
                                </div>
                                <motion.button
                                  type="button"
                                  onClick={() => {
                                    if (assignFormGroupId === "") {
                                      toast.error("Select an add-on group");
                                      return;
                                    }
                                    assignOptionToMeal(meal.id, {
                                      meal_option_group_id: assignFormGroupId,
                                      is_required: assignFormRequired,
                                      sort_order: assignFormSortOrder,
                                    }).then(() => {
                                      setAssignFormGroupId("");
                                      setAssignFormSortOrder((prev) => prev + 1);
                                    });
                                  }}
                                  disabled={assigningToMealId === meal.id || assignFormGroupId === ""}
                                  whileHover={{ scale: 1.02 }}
                                  whileTap={{ scale: 0.98 }}
                                  className="px-4 py-2 rounded-lg font-medium bg-cyan-600 hover:bg-cyan-700 text-white disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                                >
                                  {assigningToMealId === meal.id ? (
                                    <span className="flex items-center gap-2">
                                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                      Assigning...
                                    </span>
                                  ) : (
                                    "Assign"
                                  )}
                                </motion.button>
                              </div>
                            </div>
                          )}

                          {/* Assigned to this meal */}
                          <div className="mb-4">
                            <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-2">
                              Assigned to this meal
                            </div>
                            {loadingMealOptionsId === meal.id ? (
                              <div className="flex items-center gap-2 py-2">
                                <div className="w-4 h-4 border-2 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin" />
                                <span className="text-slate-500 dark:text-slate-400 text-sm">Loading...</span>
                              </div>
                            ) : (mealAssignedOptions[meal.id]?.length ?? 0) === 0 ? (
                              <p className="text-slate-500 dark:text-slate-400 text-sm py-1">No add-ons assigned yet.</p>
                            ) : (
                              <div className="flex flex-wrap gap-2">
                                {[...(mealAssignedOptions[meal.id] ?? [])]
                                  .sort((a, b) => a.sort_order - b.sort_order)
                                  .map((a, idx) => {
                                    const group = optionGroups.find((g) => g.id === a.meal_option_group_id);
                                    const isDeleting = deletingMealOption?.mealId === meal.id && deletingMealOption?.optionId === a.id;
                                    return (
                                      <div
                                        key={a.id != null ? String(a.id) : `${a.meal_option_group_id}-${idx}`}
                                        className="inline-flex items-center gap-2 py-1.5 px-2.5 rounded-lg bg-cyan-50 dark:bg-cyan-900/20 border border-cyan-200 dark:border-cyan-700 text-sm"
                                      >
                                        <span className="font-medium text-slate-900 dark:text-white">{group?.name ?? `Group #${a.meal_option_group_id}`}</span>
                                        <span className="text-xs text-slate-500 dark:text-slate-400">order {a.sort_order}</span>
                                        {a.is_required && (
                                          <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">Required</span>
                                        )}
                                        {a.id != null && (
                                          <motion.button
                                            type="button"
                                            onClick={() => deleteMealOption(meal.id, a.meal_option_group_id)}
                                            disabled={isDeleting}
                                            whileHover={{ scale: 1.05 }}
                                            whileTap={{ scale: 0.95 }}
                                            className="p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 rounded transition-colors disabled:opacity-50"
                                            title="Remove add-on from meal"
                                          >
                                            
                                            {isDeleting ? (
                                              <span className="w-4 h-4 block border-2 border-red-500/30 border-t-red-500 rounded-full animate-spin" />
                                            ) : (
                                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                              </svg>
                                            )}
                                          </motion.button>
                                        )}
                                      </div>
                                    );
                                  })}
                              </div>
                            )}
                          </div>

                      

                          {/* All add-on groups (reference) */}
                          {/* {!isLoadingOptionGroups && optionGroups.length > 0 && (
                            <div>
                              <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-2">
                                Add-on groups (reference)
                              </div>
                              <div className="space-y-3">
                                {optionGroups.map((group) => {
                                  const isAssigned = (mealAssignedOptions[meal.id] ?? []).some((a) => a.meal_option_group_id === group.id);
                                  return (
                                  <div
                                    key={group.id}
                                    className={`rounded-xl overflow-hidden border-2 transition-colors ${
                                      isAssigned
                                        ? "border-cyan-500 bg-cyan-50/50 dark:bg-cyan-900/20 dark:border-cyan-500 shadow-md shadow-cyan-500/10"
                                        : "border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800/50"
                                    }`}
                                  >
                                    <div className={`px-3 py-2 flex flex-wrap items-center gap-2 ${isAssigned ? "bg-cyan-100 dark:bg-cyan-900/40" : "bg-slate-100 dark:bg-slate-700/50"}`}>
                                      {isAssigned && (
                                        <span className="px-1.5 py-0.5 rounded text-xs font-semibold bg-cyan-600 text-white dark:bg-cyan-500 dark:text-slate-900">
                                          Assigned
                                        </span>
                                      )}
                                      <span className="font-semibold text-slate-900 dark:text-white">{group.name}</span>
                                      <span className="text-xs text-slate-500 dark:text-slate-400" dir="rtl">{group.name_ar}</span>
                                      <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300 capitalize">
                                        {group.type.replace("_", " ")}
                                      </span>
                                      {group.is_required && (
                                        <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                                          Required
                                        </span>
                                      )}
                                    </div>
                                    <div className="px-3 py-2 flex flex-wrap gap-2">
                                      {group.values && group.values.length > 0 ? (
                                        [...group.values].sort((a, b) => a.sort_order - b.sort_order).map((v) => (
                                          <div
                                            key={v.id}
                                            className="inline-flex items-center gap-2 py-1.5 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 text-sm"
                                          >
                                            <span className="font-medium text-slate-900 dark:text-white">{v.name}</span>
                                            <span className="text-xs text-slate-500 dark:text-slate-400" dir="rtl">{v.name_ar}</span>
                                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                              {v.price_modifier === 0 ? "—" : `+${v.price_modifier} SAR`}
                                            </span>
                                            {!v.is_available && (
                                              <span className="px-1.5 py-0.5 rounded text-xs bg-slate-200 dark:bg-slate-600 text-slate-600 dark:text-slate-400">
                                                Unavailable
                                              </span>
                                            )}
                                          </div>
                                        ))
                                      ) : (
                                        <span className="text-sm text-slate-500 dark:text-slate-400 italic">No options</span>
                                      )}
                                    </div>
                                  </div>
                                  );
                                })}
                              </div>
                            </div>
                          )} */}
                        </td>
                      </tr>
                    )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {!isLoadingMeals && meals.length > 0 && (
            <div className="mt-6 flex items-center justify-between border-t border-slate-200 dark:border-slate-700 pt-4">
              {/* Results Info */}
              <div className="text-sm text-slate-600 dark:text-slate-400">
                Showing <span className="font-semibold text-slate-900 dark:text-white">{startIndex + 1}</span> to{" "}
                <span className="font-semibold text-slate-900 dark:text-white">
                  {Math.min(endIndex, meals.length)}
                </span>{" "}
                of <span className="font-semibold text-slate-900 dark:text-white">{meals.length}</span> entries
              </div>

              {/* Pagination Controls */}
              <div className="flex items-center gap-2">
                {/* Previous Button */}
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

                {/* Page Numbers */}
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

                {/* Next Button */}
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
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteModal && mealToDelete && (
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
                Delete Meal
              </h3>

              {/* Message */}
              <p className="text-center text-slate-600 dark:text-slate-400 mb-2">
                Are you sure you want to delete this meal?
              </p>
              <div className="text-center mb-6">
                <p className="font-semibold text-slate-900 dark:text-white">
                  {mealToDelete.name}
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400" dir="rtl">
                  {mealToDelete.name_ar}
                </p>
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
                  className="flex-1 px-4 py-2.5 rounded-xl font-semibold border-2 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </motion.button>
                <motion.button
                  onClick={handleDelete}
                  disabled={isDeleting}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="flex-1 px-4 py-2.5 rounded-xl font-semibold bg-red-600 hover:bg-red-700 text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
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

      {/* Edit Meal Modal */}
      <AnimatePresence>
        {showEditModal && mealToEdit && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-4xl w-full p-8 my-8"
            >
              {/* Header */}
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <svg className="w-6 h-6 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                    />
                  </svg>
                  Edit Meal
                </h3>
                <button
                  onClick={closeEditModal}
                  className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {isLoadingMeal ? (
                <div className="text-center py-12">
                  <div className="w-12 h-12 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin mx-auto mb-4"></div>
                  <p className="text-slate-600 dark:text-slate-400">Loading meal details...</p>
                </div>
              ) : (
                <form onSubmit={handleUpdate} className="space-y-6">
                  {/* Info Message */}
                  <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 mb-6">
                    <p className="text-sm text-blue-800 dark:text-blue-300">
                      <strong>Note:</strong> Only Name, Calories, and Availability can be updated. Other fields are read-only.
                    </p>
                  </div>

                  {/* Editable: Name */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Name <span className="text-red-500">*</span>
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

                  {/* Editable: Calories */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Calories <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="calories"
                      value={editFormData.calories}
                      onChange={handleEditInputChange}
                      className={`w-full px-4 py-3 rounded-xl border ${
                        editErrors.calories
                          ? "border-red-500 focus:ring-red-500"
                          : "border-slate-300 dark:border-slate-600 focus:ring-blue-500"
                      } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:outline-none transition-all`}
                    />
                    {editErrors.calories && <p className="text-red-500 text-sm mt-1">{editErrors.calories}</p>}
                  </div>

                  {/* Editable: Availability */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Availability
                    </label>
                    <div className="flex items-center h-12 px-4 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700">
                      <input
                        type="checkbox"
                        name="is_available"
                        checked={editFormData.is_available}
                        onChange={handleEditInputChange}
                        className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                      />
                      <span className="ml-3 text-slate-700 dark:text-slate-300">Available for order</span>
                    </div>
                  </div>

                  {/* Read-only Information */}
                  {/* <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
                    <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">
                      Current Details (Read-only)
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-slate-500 dark:text-slate-400">Arabic Name</p>
                        <p className="text-slate-900 dark:text-white font-medium" dir="rtl">{editFormData.name_ar}</p>
                      </div>
                      <div>
                        <p className="text-slate-500 dark:text-slate-400">Category</p>
                        <p className="text-slate-900 dark:text-white font-medium capitalize">{editFormData.category}</p>
                      </div>
                      <div>
                        <p className="text-slate-500 dark:text-slate-400">Protein</p>
                        <p className="text-slate-900 dark:text-white font-medium">{editFormData.protein}g</p>
                      </div>
                      <div>
                        <p className="text-slate-500 dark:text-slate-400">Carbs</p>
                        <p className="text-slate-900 dark:text-white font-medium">{editFormData.carbs}g</p>
                      </div>
                      <div>
                        <p className="text-slate-500 dark:text-slate-400">Fat</p>
                        <p className="text-slate-900 dark:text-white font-medium">{editFormData.fat}g</p>
                      </div>
                      <div>
                        <p className="text-slate-500 dark:text-slate-400">Price</p>
                        <p className="text-slate-900 dark:text-white font-medium">{editFormData.price} SAR</p>
                      </div>
                    </div>
                  </div> */}

                  {/* Action Buttons */}
                  <div className="flex items-center gap-4 pt-4 justify-end">
                    <motion.button
                      type="submit"
                      disabled={isUpdating}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className="float-end bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 text-white px-8 py-3 rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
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
                          Update Meal
                        </>
                      )}
                    </motion.button>

                    <motion.button
                      type="button"
                      onClick={closeEditModal}
                      disabled={isUpdating}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className="px-8 py-3 rounded-xl font-semibold border-2 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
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
