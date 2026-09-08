import { useState, useEffect, useCallback } from 'react';
import {
  fetchGapAnalysis,
  GapAnalysisResponse,
  GapAnalysisQueryParams,
} from '@/services/gapAnalysisApi';

export function useGapAnalysis(initialParams: GapAnalysisQueryParams = {}) {
  const [data, setData] = useState<GapAnalysisResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [params, setParams] = useState<GapAnalysisQueryParams>(initialParams);

  const loadData = useCallback(async (isPullToRefresh = false) => {
    if (isPullToRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const response = await fetchGapAnalysis(params);
      setData(response);
    } catch (err: any) {
      console.error('useGapAnalysis error:', err);
      setError(err?.message || 'Failed to load wardrobe analysis');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [params]);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const updateCategoryFilter = useCallback((category?: string) => {
    setParams((prev) => ({
      ...prev,
      target_category: category || undefined,
      page: 1,
    }));
  }, []);

  const updateSorting = useCallback((sortBy: 'gap_score' | 'delta_cliques' | 'rescued_orphans') => {
    setParams((prev) => ({
      ...prev,
      sort_by: sortBy,
      page: 1,
    }));
  }, []);

  const updateOrphanFilter = useCallback((orphanId?: string) => {
    setParams((prev) => ({
      ...prev,
      target_orphan_id: orphanId || undefined,
      page: 1,
    }));
  }, []);

  const onRefresh = useCallback(() => {
    loadData(true);
  }, [loadData]);

  return {
    data,
    loading,
    refreshing,
    error,
    params,
    setParams,
    updateCategoryFilter,
    updateOrphanFilter,
    updateSorting,
    refetch: loadData,
    onRefresh,
  };
}
