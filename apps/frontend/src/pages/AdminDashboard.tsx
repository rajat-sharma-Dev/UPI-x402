/**
 * Admin Dashboard Page
 * 
 * Monitor batch settlements, LP quotes, payments, and vault health
 */

import { useState, useEffect } from 'react';

interface BatchStats {
  currentBatch: {
    id: string;
    totalUsdc: string;
    paymentCount: number;
    age: number;
  } | null;
  totalSettled: {
    count: number;
    totalUsdc: string;
    totalInr: string;
  };
}

interface LpProvider {
  id: string;
  name: string;
}

interface LpProvidersResponse {
  providers: string[];
  count: number;
}

interface Payment {
  id: string;
  txHash: string;
  usdcAmount: string;
  inrAmount: string;
  status: string;
  timestamp: string;
  merchantUpi?: string;
  payoutStatus?: string;
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4021';

export function AdminDashboard() {
  const [batchStats, setBatchStats] = useState<BatchStats | null>(null);
  const [lpProviders, setLpProviders] = useState<LpProvider[]>([]);
  const [recentPayments, setRecentPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [autoRefresh, setAutoRefresh] = useState(true);

  const fetchDashboardData = async () => {
    try {
      setError('');
      
      // Fetch batch stats
      const batchRes = await fetch(`${API_URL}/api/v1/admin/batch/stats`);
      if (!batchRes.ok) throw new Error('Failed to fetch batch stats');
      const batchData = await batchRes.json();
      setBatchStats(batchData);

      // Fetch LP providers
      const lpRes = await fetch(`${API_URL}/api/v1/admin/lp/providers`);
      if (!lpRes.ok) throw new Error('Failed to fetch LP providers');
      const lpData: LpProvidersResponse = await lpRes.json();
      
      // Convert string array to objects
      const providerObjects: LpProvider[] = lpData.providers.map((id) => ({
        id,
        name: id.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
      }));
      setLpProviders(providerObjects);

      // TODO: Fetch recent payments from backend
      // For now, use mock data
      setRecentPayments([]);

      setLoading(false);
    } catch (err: any) {
      console.error('Dashboard fetch error:', err);
      setError(err.message || 'Failed to load dashboard data');
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  useEffect(() => {
    if (autoRefresh) {
      const interval = setInterval(fetchDashboardData, 30000); // Refresh every 30s
      return () => clearInterval(interval);
    }
  }, [autoRefresh]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-800">Admin Dashboard</h1>
            <p className="text-gray-600 mt-1">Monitor batch settlements, LPs, and payments</p>
          </div>
          <div className="flex items-center space-x-4">
            <label className="flex items-center space-x-2 text-sm">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="rounded"
              />
              <span className="text-gray-700">Auto-refresh (30s)</span>
            </label>
            <button
              onClick={fetchDashboardData}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              🔄 Refresh
            </button>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6">
            ❌ {error}
          </div>
        )}

        {/* Current Batch Status */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
          <h2 className="text-xl font-bold text-gray-800 mb-4">📦 Current Batch</h2>
          {batchStats?.currentBatch ? (
            <div className="grid md:grid-cols-3 gap-4">
              <div className="p-4 bg-blue-50 rounded-lg">
                <p className="text-sm text-gray-600">Total USDC</p>
                <p className="text-2xl font-bold text-blue-600">
                  ${parseFloat(batchStats.currentBatch.totalUsdc).toLocaleString()}
                </p>
              </div>
              <div className="p-4 bg-green-50 rounded-lg">
                <p className="text-sm text-gray-600">Payments</p>
                <p className="text-2xl font-bold text-green-600">
                  {batchStats.currentBatch.paymentCount}
                </p>
              </div>
              <div className="p-4 bg-purple-50 rounded-lg">
                <p className="text-sm text-gray-600">Accumulation Time</p>
                <p className="text-2xl font-bold text-purple-600">
                  {Math.floor(batchStats.currentBatch.age / 60)}m {batchStats.currentBatch.age % 60}s
                </p>
              </div>
            </div>
          ) : (
            <p className="text-gray-500">No active batch. Waiting for payments...</p>
          )}
        </div>

        {/* Overall Statistics */}
        <div className="grid md:grid-cols-3 gap-6 mb-6">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">Total Batches Settled</h3>
            <p className="text-3xl font-bold text-gray-900">
              {batchStats?.totalSettled.count || 0}
            </p>
          </div>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">Total USDC Settled</h3>
            <p className="text-3xl font-bold text-gray-900">
              ${parseFloat(batchStats?.totalSettled.totalUsdc || '0').toLocaleString()}
            </p>
          </div>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">Total INR Settled</h3>
            <p className="text-3xl font-bold text-gray-900">
              ₹{parseFloat(batchStats?.totalSettled.totalInr || '0').toLocaleString()}
            </p>
          </div>
        </div>

        {/* LP Providers */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
          <h2 className="text-xl font-bold text-gray-800 mb-4">🏦 LP Providers</h2>
          {lpProviders.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead>
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">ID</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Provider Name</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {lpProviders.map((lp) => (
                    <tr key={lp.id}>
                      <td className="px-4 py-3 text-sm font-mono text-gray-600">{lp.id}</td>
                      <td className="px-4 py-3 text-sm font-medium text-gray-900">{lp.name}</td>
                      <td className="px-4 py-3 text-sm">
                        <span className="px-2 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-800">
                          Active
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-gray-500">No LP providers configured</p>
          )}
        </div>

        {/* Recent Payments */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h2 className="text-xl font-bold text-gray-800 mb-4">💳 Recent Payments</h2>
          {recentPayments.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead>
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">TX Hash</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">USDC</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">INR</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {recentPayments.map((payment) => (
                    <tr key={payment.id}>
                      <td className="px-4 py-3 text-sm font-mono text-gray-600">
                        {payment.txHash.slice(0, 10)}...
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">${payment.usdcAmount}</td>
                      <td className="px-4 py-3 text-sm text-gray-900">₹{payment.inrAmount}</td>
                      <td className="px-4 py-3 text-sm">
                        <span className="px-2 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-800">
                          {payment.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {new Date(payment.timestamp).toLocaleTimeString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-gray-500">No recent payments</p>
          )}
        </div>
      </div>
    </div>
  );
}
