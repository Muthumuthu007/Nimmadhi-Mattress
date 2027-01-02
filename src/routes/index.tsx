import FactoryWorkspace from '../pages/FactoryWorkspace';
import React from 'react';
import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';
import Layout from '../components/Layout';
import Dashboard from '../pages/Dashboard';
import GRN from '../pages/GRN';
import Inventory from '../pages/Inventory';
import Production from '../pages/Production';
import FactoryQrStock from '../pages/FactoryQrStock';
import OutletProductCodes from '../pages/OutletProductCodes';
import Costing from '../pages/Costing';
import Dispatched from '../pages/Dispatched';
import Reports from '../pages/Reports';
import DailyReport from '../pages/reports/DailyReport';
import WeeklyReport from '../pages/reports/WeeklyReport';
import MonthlyReport from '../pages/reports/MonthlyReport';
import DailyConsumption from '../pages/reports/DailyConsumption';
import WeeklyConsumption from '../pages/reports/WeeklyConsumption';
import MonthlyConsumption from '../pages/reports/MonthlyConsumption';
import Login from '../pages/Login';
import Unauthorized from '../pages/Unauthorized';
import Admin from '../pages/Admin';
import ProductAvailability from '../pages/ProductAvailability';
import ProtectedRoute from '../components/ProtectedRoute';
import AdminRoute from '../components/AdminRoute';
import PermissionGuard from '../components/PermissionGuard';
import SignUp from '../pages/SignUp';
import DispatchedDaily from '../pages/DispatchedDaily';
import DispatchedWeekly from '../pages/DispatchedWeekly';
import DispatchedMonthly from '../pages/DispatchedMonthly';
import GrnDaily from '../pages/GrnDaily';
import GrnWeekly from '../pages/GrnWeekly';
import GrnMonthly from '../pages/GrnMonthly';
import DailyInward from '../pages/reports/DailyInward';
import WeeklyInward from '../pages/reports/WeeklyInward';
import MonthlyInward from '../pages/reports/MonthlyInward';
import MonthlyInwardGrid from '../pages/reports/MonthlyInwardGrid';
import MonthlyOutwardGrid from '../pages/reports/MonthlyOutwardGrid';
import UnitTracking from '../pages/UnitTracking';
import QRReprint from '../pages/QRReprint';
import CreditNote from '../pages/CreditNote';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Navigate to="/login" replace />,
  },
  {
    path: '/login',
    element: <Login />,
  },
  {
    path: '/unauthorized',
    element: <Unauthorized />,
  },
  {
    path: '/signup',
    element: <SignUp />,
  },
  {
    path: '/admin',
    element: (
      <AdminRoute>
        <Layout />
      </AdminRoute>
    ),
    children: [
      {
        index: true,
        element: <Admin />,
      },
      {path: 'product-availability', element: <ProductAvailability />},
    ],
  },
  {
    path: '/dashboard',
    element: (
      <ProtectedRoute>
        <Layout />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: (
          <PermissionGuard permission="dashboard">
            <Dashboard />
          </PermissionGuard>
        ),
      },
      {
        path: 'grn',
        element: (
          <PermissionGuard permission="grn">
            <Outlet />
          </PermissionGuard>
        ),
        children: [
          {
            index: true,
            element: <GRN />,
          },
          {
            path: 'daily',
            element: <GrnDaily />,
          },
          {
            path: 'weekly',
            element: <GrnWeekly />,
          },
          {
            path: 'monthly',
            element: <GrnMonthly />,
          },
        ],
      },
      {
        path: 'costing',
        element: (
          <PermissionGuard permission="costing">
            <Costing />
          </PermissionGuard>
        ),
      },
      {
        path: 'inventory',
        element: (
          <PermissionGuard permission="inventory">
            <Inventory />
          </PermissionGuard>
        ),
      },
      {
        path: 'production',
        element: (
          <PermissionGuard permission="production">
            <Production />
          </PermissionGuard>
        ),
      },
      { path: 'factory-operations', element: <FactoryWorkspace /> },
      { path: 'factory-stock', element: <FactoryQrStock /> },
      { path: 'outlet-product-codes', element: <PermissionGuard permission="production"><OutletProductCodes /></PermissionGuard> },
      {path: 'qr-reprints', element: <QRReprint />},
      {
        path: 'unit-tracking',
        element: (
          <PermissionGuard permission="production">
            <UnitTracking />
          </PermissionGuard>
        ),
      },
      {
        path: 'credit-note',
        element: (
          <PermissionGuard permission="production">
            <CreditNote />
          </PermissionGuard>
        ),
      },

      {
        path: 'dispatched',
        element: (
          <PermissionGuard permission="dispatch">
            <Dispatched />
          </PermissionGuard>
        ),
        children: [
          {
            path: 'daily',
            element: <DispatchedDaily />,
          },
          {
            path: 'weekly',
            element: <DispatchedWeekly />,
          },
          {
            path: 'monthly',
            element: <DispatchedMonthly />,
          },
          {
            path: 'daily-grouped',
            element: <Navigate to="/dashboard/dispatched/daily" replace />,
          },
          {
            path: 'weekly-grouped',
            element: <Navigate to="/dashboard/dispatched/weekly" replace />,
          },
          {
            path: 'monthly-grouped',
            element: <Navigate to="/dashboard/dispatched/monthly" replace />,
          },
        ],
      },
      {
        path: 'reports',
        element: (
          <PermissionGuard permission="reports">
            <Outlet />
          </PermissionGuard>
        ),
        children: [
          {
            index: true,
            element: <Reports />,
          },
          {
            path: 'dispatch',
            element: (
              <PermissionGuard permission="dispatch">
                <Outlet />
              </PermissionGuard>
            ),
            children: [
              { index: true, element: <Navigate to="/dashboard/reports" replace /> },
              { path: 'daily', element: <DispatchedDaily backTo="/dashboard/reports" /> },
              { path: 'weekly', element: <DispatchedWeekly backTo="/dashboard/reports" /> },
              { path: 'monthly', element: <DispatchedMonthly backTo="/dashboard/reports" /> },
            ],
          },
          {
            path: 'daily',
            element: <DailyReport />,
          },
          {
            path: 'weekly',
            element: <WeeklyReport />,
          },
          {
            path: 'monthly',
            element: <MonthlyReport />,
          },
          {
            path: 'consumption/daily',
            element: <DailyConsumption />,
          },
          {
            path: 'consumption/weekly',
            element: <WeeklyConsumption />,
          },
          {
            path: 'consumption/monthly',
            element: <MonthlyConsumption />,
          },
          {
            path: 'inward/daily',
            element: <DailyInward />,
          },
          {
            path: 'inward/weekly',
            element: <WeeklyInward />,
          },
          {
            path: 'inward/monthly',
            element: <MonthlyInward />,
          },
          {
            path: 'inward-outward/inward',
            element: <MonthlyInwardGrid />,
          },
          {
            path: 'inward-outward/outward',
            element: <MonthlyOutwardGrid />,
          },
        ],
      },
    ],
  },
]);
