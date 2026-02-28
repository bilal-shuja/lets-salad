"use client";

import { useState, useEffect, Fragment } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { apiRequest } from "@/lib/api";
import toast from "react-hot-toast";

interface MealPlanItemMeal {
  id: number;
  name: string;
  name_ar: string;
  category: string;
  image_url: string | null;
}

interface MealPlanItem {
  id: number;
  meal_id: number;
  meal: MealPlanItemMeal;
  quantity: number;
}

interface MealPlan {
  id: number;
  subscription_id: number;
  user_id: number;
  subscription: { id: number; subscription_type: string };
  user: { id: number; name: string; email: string; phone: string };
  delivery_date: string;
  day_name: string;
  date_str: string;
  status: string;
  selected_at: string;
  can_modify_until: string | null;
  estimated_delivery_time: string | null;
  estimated_delivery_time_formatted: string | null;
  delivery_time: string | null;
  delivery_time_formatted: string | null;
  items: MealPlanItem[];
  created_at: string;
  updated_at: string;
}

interface Pagination {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

type ViewMode = "all" | "today";

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "in_preparation", label: "In Preparation" },
  { value: "delivered", label: "Delivered" },
];

export default function MealPlanPage() {
  const [mealPlans, setMealPlans] = useState<MealPlan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [todayDate, setTodayDate] = useState<string | null>(null);

  // Update status modal
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [planToUpdate, setPlanToUpdate] = useState<MealPlan | null>(null);
  const [isLoadingPlan, setIsLoadingPlan] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateForm, setUpdateForm] = useState({
    status: "pending",
    estimated_delivery_time: "",
    delivery_time: "",
  });
  const [updateErrors, setUpdateErrors] = useState<Record<string, string>>({});

  const fetchMealPlans = async (page: number = 1) => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem("token");
      const response = await apiRequest(`/v1/admin/listMealPlans?page=${page}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.code === 200) {
        if (response.meal_plans) {
          setMealPlans(response.meal_plans);
        } else {
          setMealPlans([]);
        }
        if (response.pagination) {
          setPagination(response.pagination);
        } else {
          setPagination(null);
        }
      } else {
        toast.error(response.message || "Failed to fetch meal plans");
        setMealPlans([]);
        setPagination(null);
      }
    } catch (error) {
      console.error("Error fetching meal plans:", error);
      toast.error("Failed to load meal plans. Please try again.");
      setMealPlans([]);
      setPagination(null);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTodayMealPlans = async () => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem("token");
      const response = await apiRequest("/v1/admin/getTodayMealPlans", {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.code === 200) {
        setMealPlans(response.meal_plans ?? []);
        setTodayDate(response.date ?? null);
        setPagination(null);
      } else {
        toast.error(response.message || "Failed to fetch today's meal plans");
        setMealPlans([]);
        setTodayDate(null);
      }
    } catch (error) {
      console.error("Error fetching today's meal plans:", error);
      toast.error("Failed to load today's meal plans.");
      setMealPlans([]);
      setTodayDate(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (viewMode === "today") {
      fetchTodayMealPlans();
    } else {
      fetchMealPlans(currentPage);
    }
  }, [viewMode, currentPage]);

  const openUpdateModal = async (plan: MealPlan) => {
    setPlanToUpdate(plan);
    setShowUpdateModal(true);
    setUpdateForm({
      status: plan.status,
      estimated_delivery_time: plan.estimated_delivery_time ? plan.estimated_delivery_time.slice(0, 8) : "",
      delivery_time: plan.delivery_time ? plan.delivery_time.slice(0, 8) : "",
    });
    setUpdateErrors({});
    setIsLoadingPlan(true);
    try {
      const token = localStorage.getItem("token");
      const response = await apiRequest(`/v1/admin/getMealPlan/${plan.id}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.code === 200 && response.meal_plan) {
        const p = response.meal_plan as MealPlan;
        setPlanToUpdate(p);
        setUpdateForm({
          status: p.status,
          estimated_delivery_time: p.estimated_delivery_time ? String(p.estimated_delivery_time).slice(0, 8) : "",
          delivery_time: p.delivery_time ? String(p.delivery_time).slice(0, 8) : "",
        });
      } else {
        toast.error(response.message || "Failed to load meal plan");
        setShowUpdateModal(false);
      }
    } catch (error) {
      console.error("Error fetching meal plan:", error);
      toast.error("Failed to load meal plan details.");
      setShowUpdateModal(false);
    } finally {
      setIsLoadingPlan(false);
    }
  };

  const closeUpdateModal = () => {
    setShowUpdateModal(false);
    setPlanToUpdate(null);
    setUpdateForm({ status: "pending", estimated_delivery_time: "", delivery_time: "" });
    setUpdateErrors({});
  };

  const validateUpdateForm = () => {
    const err: Record<string, string> = {};
    if (!updateForm.status.trim()) err.status = "Status is required";
    setUpdateErrors(err);
    return Object.keys(err).length === 0;
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planToUpdate || !validateUpdateForm()) return;
    setIsUpdating(true);
    try {
      const token = localStorage.getItem("token");
      const payload = {
        status: updateForm.status,
        estimated_delivery_time: updateForm.estimated_delivery_time ? `${updateForm.estimated_delivery_time}${updateForm.estimated_delivery_time.length === 5 ? ":00" : ""}` : null,
        delivery_time: updateForm.delivery_time ? `${updateForm.delivery_time}${updateForm.delivery_time.length === 5 ? ":00" : ""}` : null,
      };
      if (payload.estimated_delivery_time === ":00") payload.estimated_delivery_time = null;
      if (payload.delivery_time === ":00") payload.delivery_time = null;
      const response = await apiRequest(`/v1/admin/updateMealPlanStatus/${planToUpdate.id}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.code === 200) {
        toast.success(response.message || "Meal plan status updated");
        setMealPlans((prev) =>
          prev.map((p) =>
            p.id === planToUpdate.id
              ? {
                  ...p,
                  status: updateForm.status,
                  estimated_delivery_time: payload.estimated_delivery_time,
                  delivery_time: payload.delivery_time,
                }
              : p
          )
        );
        closeUpdateModal();
      } else {
        toast.error(response.message || "Failed to update meal plan status");
      }
    } catch (error) {
      console.error("Error updating meal plan status:", error);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setIsUpdating(false);
    }
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleExpand = (id: number) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const formatDateTime = (str: string | null) => {
    if (!str) return "-";
    try {
      const d = new Date(str);
      return d.toLocaleString(undefined, {
        dateStyle: "short",
        timeStyle: "short",
      });
    } catch {
      return str;
    }
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8 flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 bg-clip-text text-transparent">
            Meal Plans
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-2">
            {viewMode === "today"
              ? todayDate
                ? `Today's meal plans · ${todayDate}`
                : "View today's meal plans"
              : "View customer meal plans by delivery date"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <motion.button
            onClick={() => setViewMode("all")}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className={`px-4 py-2 rounded-xl font-semibold transition-all cursor-pointer ${
              viewMode === "all"
                ? "bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 text-white shadow-lg"
                : "bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600"
            }`}
          >
            All Plans
          </motion.button>
          <motion.button
            onClick={() => setViewMode("today")}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className={`px-4 py-2 rounded-xl font-semibold transition-all cursor-pointer ${
              viewMode === "today"
                ? "bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 text-white shadow-lg"
                : "bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600"
            }`}
          >
            Today
          </motion.button>
        </div>
      </div>

      {/* List */}
      <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl border border-slate-200/50 dark:border-white/10 shadow-xl p-8">
        {isLoading ? (
          <div className="text-center py-12">
            <div className="w-12 h-12 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-slate-600 dark:text-slate-400">Loading meal plans...</p>
          </div>
        ) : mealPlans.length === 0 ? (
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
                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
              />
            </svg>
            <p className="text-lg font-medium text-slate-600 dark:text-slate-400">No meal plans found</p>
            <p className="text-sm text-slate-500 dark:text-slate-500 mt-2">
              Meal plans will appear here when customers select meals for delivery.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto overflow-y-auto max-h-[700px]">
            <table className="w-full min-w-[900px]">
              <thead className="bg-gradient-to-r from-slate-100 to-slate-50 dark:from-slate-700 dark:to-slate-800 sticky top-0 z-10">
                <tr>
                  <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    ID
                  </th>
                  <th className="px-3 py-3 text-left text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    User
                  </th>
                  <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Subscription
                  </th>
                  <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Delivery Date
                  </th>
                  <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Day
                  </th>
                  <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Items
                  </th>
                  <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Selected At
                  </th>
                  <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider w-10">
                    Details
                  </th>
                  <th className="px-3 py-3 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                {mealPlans.map((plan, index) => (
                  <Fragment key={plan.id}>
                    <motion.tr
                      key={plan.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.03 }}
                      className="hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                    >
                      <td className="px-3 py-2 text-sm text-slate-900 dark:text-slate-100 text-center font-medium">
                        {plan.id}
                      </td>
                      <td className="px-3 py-2 text-sm text-slate-900 dark:text-slate-100">
                        <div className="font-medium">{plan.user.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{plan.user.email}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{plan.user.phone}</div>
                      </td>
                      <td className="px-3 py-2 text-sm text-center">
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                          {plan.subscription.subscription_type}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-sm text-slate-900 dark:text-slate-100 text-center">
                        {plan.delivery_date}
                      </td>
                      <td className="px-3 py-2 text-sm text-slate-900 dark:text-slate-100 text-center">
                        {plan.day_name}
                        <div className="text-xs text-slate-500 dark:text-slate-400">{plan.date_str}</div>
                      </td>
                      <td className="px-3 py-2 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${
                            plan.status === "pending"
                              ? "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300"
                              : plan.status === "delivered"
                                ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                                : "bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-300"
                          }`}
                        >
                          {plan.status}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-sm text-slate-900 dark:text-slate-100 text-center font-medium">
                        {plan.items?.length ?? 0}
                      </td>
                      <td className="px-3 py-2 text-sm text-slate-600 dark:text-slate-400 text-center">
                        {formatDateTime(plan.selected_at)}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <motion.button
                          onClick={() => toggleExpand(plan.id)}
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors cursor-pointer"
                          title={expandedId === plan.id ? "Collapse" : "Expand items"}
                        >
                          <svg
                            className={`w-4 h-4 transition-transform ${expandedId === plan.id ? "rotate-180" : ""}`}
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                        </motion.button>
                      </td>
                      <td className="px-3 py-2 text-center">
                        <motion.button
                          onClick={() => openUpdateModal(plan)}
                          whileHover={{ scale: 1.08 }}
                          whileTap={{ scale: 0.95 }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-900/20 hover:bg-cyan-100 dark:hover:bg-cyan-900/30 border border-cyan-200/60 dark:border-cyan-700/50 transition-colors cursor-pointer"
                          title="Update status"
                        >
                          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                          <span>Status</span>
                        </motion.button>
                      </td>
                    </motion.tr>
                    <AnimatePresence>
                      {expandedId === plan.id && plan.items && plan.items.length > 0 && (
                        <motion.tr
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="bg-slate-50 dark:bg-slate-800/50"
                        >
                          <td colSpan={10} className="px-4 py-4">
                            <div className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">
                              Meals in this plan
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                              {plan.items.map((item) => (
                                <div
                                  key={item.id}
                                  className="flex items-center gap-3 p-3 rounded-xl bg-white dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600"
                                >
                                  {item.meal.image_url ? (
                                    <img
                                      src={item.meal.image_url}
                                      alt={item.meal.name}
                                      className="w-12 h-12 rounded-lg object-cover flex-shrink-0"
                                    />
                                  ) : (
                                    <div className="w-12 h-12 rounded-lg bg-slate-200 dark:bg-slate-600 flex items-center justify-center flex-shrink-0">
                                      <span className="text-slate-500 text-lg">🍽</span>
                                    </div>
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <p className="font-medium text-slate-900 dark:text-white truncate">
                                      {item.meal.name}
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate" dir="rtl">
                                      {item.meal.name_ar}
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                                      {item.meal.category} · Qty: {item.quantity}
                                    </p>
                                  </div>
                                </div>
                              ))}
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
        )}

        {/* Pagination (only for "all" view) */}
        {!isLoading && viewMode === "all" && pagination && pagination.total > 0 && (
          <div className="mt-6 flex items-center justify-between border-t border-slate-200 dark:border-slate-700 pt-4">
            <div className="text-sm text-slate-600 dark:text-slate-400">
              Showing page{" "}
              <span className="font-semibold text-slate-900 dark:text-white">{pagination.current_page}</span> of{" "}
              <span className="font-semibold text-slate-900 dark:text-white">{pagination.last_page}</span> (
              <span className="font-semibold text-slate-900 dark:text-white">{pagination.total}</span> total)
            </div>

            <div className="flex items-center gap-2">
              <motion.button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={pagination.current_page <= 1}
                whileHover={{ scale: pagination.current_page <= 1 ? 1 : 1.05 }}
                whileTap={{ scale: pagination.current_page <= 1 ? 1 : 0.95 }}
                className={`px-4 py-2 rounded-lg font-medium transition-all cursor-pointer ${
                  pagination.current_page <= 1
                    ? "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed"
                    : "bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600 border border-slate-300 dark:border-slate-600"
                }`}
              >
                Previous
              </motion.button>

              <div className="flex items-center gap-1">
                {Array.from({ length: pagination.last_page }, (_, i) => i + 1).map((page) => (
                  <motion.button
                    key={page}
                    onClick={() => handlePageChange(page)}
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    className={`w-10 h-10 rounded-lg font-semibold transition-all cursor-pointer ${
                      pagination.current_page === page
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
                disabled={pagination.current_page >= pagination.last_page}
                whileHover={{ scale: pagination.current_page >= pagination.last_page ? 1 : 1.05 }}
                whileTap={{ scale: pagination.current_page >= pagination.last_page ? 1 : 0.95 }}
                className={`px-4 py-2 rounded-lg font-medium transition-all cursor-pointer ${
                  pagination.current_page >= pagination.last_page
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

      {/* Update Status Modal */}
      <AnimatePresence>
        {showUpdateModal && planToUpdate && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6 my-4"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                  Update Meal Plan Status
                </h3>
                <button
                  onClick={closeUpdateModal}
                  className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              {isLoadingPlan ? (
                <div className="text-center py-8">
                  <div className="w-10 h-10 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin mx-auto mb-3"></div>
                  <p className="text-slate-600 dark:text-slate-400 text-sm">Loading meal plan...</p>
                </div>
              ) : (
                <form onSubmit={handleUpdateStatus} className="space-y-4">
                  <div className="text-sm text-slate-600 dark:text-slate-400 mb-4">
                    Plan #{planToUpdate.id} · {planToUpdate.user.name} · {planToUpdate.delivery_date}
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Status <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={updateForm.status}
                      onChange={(e) => setUpdateForm((f) => ({ ...f, status: e.target.value }))}
                      className={`w-full px-4 py-3 rounded-xl border ${
                        updateErrors.status ? "border-red-500" : "border-slate-300 dark:border-slate-600"
                      } bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none cursor-pointer`}
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    {updateErrors.status && (
                      <p className="text-red-500 text-sm mt-1">{updateErrors.status}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Estimated delivery time
                    </label>
                    <input
                      type="time"
                      value={updateForm.estimated_delivery_time}
                      onChange={(e) =>
                        setUpdateForm((f) => ({ ...f, estimated_delivery_time: e.target.value }))
                      }
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      step="1"
                    />
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Format: HH:mm (e.g. 14:00)
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Delivery time
                    </label>
                    <input
                      type="time"
                      value={updateForm.delivery_time}
                      onChange={(e) => setUpdateForm((f) => ({ ...f, delivery_time: e.target.value }))}
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      step="1"
                    />
                  </div>
                  <div className="flex gap-3 pt-2">
                    <motion.button
                      type="button"
                      onClick={closeUpdateModal}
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
                      className="flex-1 px-4 py-2.5 rounded-xl font-semibold bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 text-white shadow-lg hover:shadow-xl cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {isUpdating ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                          Updating...
                        </>
                      ) : (
                        "Update status"
                      )}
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
