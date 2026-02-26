import { useState } from "react";
import { Link } from "wouter";
import { useKanbanData } from "@/hooks/use-kanban";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar, Clock, Users, BarChart3, TrendingUp, TrendingDown, Target, CheckCircle2, ArrowLeft, LayoutGrid } from "lucide-react";
import { format, isAfter, isBefore, subDays, subWeeks, subMonths, startOfDay, endOfDay } from "date-fns";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  ResponsiveContainer,
  Legend
} from "recharts";

interface AnalyticsMetrics {
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
  completionRate: number;
  averageTasksPerColumn: number;
  tasksByProject: { name: string; count: number; color?: string }[];
  tasksByOwner: { name: string; count: number; color?: string }[];
  tasksByColumn: { name: string; count: number }[];
  taskTrends: { date: string; created: number; completed: number }[];
  dueDateDistribution: { range: string; count: number }[];
}

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'];

export default function AnalyticsPage() {
  const { data, isLoading } = useKanbanData();
  const [dateRange, setDateRange] = useState<string>("7d");

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading analytics...</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <BarChart3 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">No data available for analytics</p>
        </div>
      </div>
    );
  }

  const { cards, columns, projects, owners } = data;

  // Calculate date range
  const now = new Date();
  const getDateRange = () => {
    switch (dateRange) {
      case "1d": return { start: subDays(now, 1), end: now };
      case "7d": return { start: subDays(now, 7), end: now };
      case "30d": return { start: subDays(now, 30), end: now };
      case "90d": return { start: subDays(now, 90), end: now };
      default: return { start: subDays(now, 7), end: now };
    }
  };

  const { start: rangeStart, end: rangeEnd } = getDateRange();

  // Calculate analytics metrics
  const calculateMetrics = (): AnalyticsMetrics => {
    const totalTasks = cards.length;
    const completedColumn = columns.find(col => col.title.toLowerCase().includes('done') || col.title.toLowerCase().includes('complete'));
    const completedTasks = completedColumn ? cards.filter(card => card.columnId === completedColumn.id).length : 0;
    
    const now = new Date();
    const overdueTasks = cards.filter(card => {
      if (!card.dueDate) return false;
      const dueDate = new Date(card.dueDate);
      return isBefore(dueDate, now) && card.columnId !== completedColumn?.id;
    }).length;

    const completionRate = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
    const averageTasksPerColumn = totalTasks > 0 ? totalTasks / columns.length : 0;

    // Tasks by project
    const tasksByProject = projects.map(project => ({
      name: project.name,
      count: cards.filter(card => card.project === project.name).length,
      color: project.color || undefined
    })).filter(item => item.count > 0);

    // Tasks by owner
    const tasksByOwner = owners.map(owner => ({
      name: owner.name,
      count: cards.filter(card => card.owner === owner.name).length,
      color: owner.color || undefined
    })).filter(item => item.count > 0);

    // Tasks by column
    const tasksByColumn = columns.map(column => ({
      name: column.title,
      count: cards.filter(card => card.columnId === column.id).length
    }));

    // Due date distribution
    const dueDateDistribution = [
      { range: "Overdue", count: overdueTasks },
      { range: "This Week", count: cards.filter(card => {
        if (!card.dueDate) return false;
        const dueDate = new Date(card.dueDate);
        const weekFromNow = subDays(now, -7);
        return isAfter(dueDate, now) && isBefore(dueDate, weekFromNow);
      }).length },
      { range: "This Month", count: cards.filter(card => {
        if (!card.dueDate) return false;
        const dueDate = new Date(card.dueDate);
        const monthFromNow = subDays(now, -30);
        const weekFromNow = subDays(now, -7);
        return isAfter(dueDate, weekFromNow) && isBefore(dueDate, monthFromNow);
      }).length },
      { range: "Future", count: cards.filter(card => {
        if (!card.dueDate) return false;
        const dueDate = new Date(card.dueDate);
        const monthFromNow = subDays(now, -30);
        return isAfter(dueDate, monthFromNow);
      }).length },
      { range: "No Due Date", count: cards.filter(card => !card.dueDate).length }
    ];

    // Task trends (simplified for demo)
    const taskTrends = Array.from({ length: 7 }, (_, i) => {
      const date = subDays(now, 6 - i);
      return {
        date: format(date, "MMM dd"),
        created: Math.floor(Math.random() * 5) + 1, // Mock data for trends
        completed: Math.floor(Math.random() * 3) + 1
      };
    });

    return {
      totalTasks,
      completedTasks,
      overdueTasks,
      completionRate,
      averageTasksPerColumn,
      tasksByProject,
      tasksByOwner,
      tasksByColumn,
      taskTrends,
      dueDateDistribution
    };
  };

  const metrics = calculateMetrics();

  return (
    <div className="h-screen overflow-y-auto bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Link href="/">
                <Button variant="outline" size="sm" className="flex items-center space-x-2">
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back to Board</span>
                </Button>
              </Link>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Analytics Dashboard</h1>
                <p className="text-gray-600 mt-1">Insights and metrics for your Kanban board</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <Select value={dateRange} onValueChange={setDateRange}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1d">Last Day</SelectItem>
                  <SelectItem value="7d">Last 7 Days</SelectItem>
                  <SelectItem value="30d">Last 30 Days</SelectItem>
                  <SelectItem value="90d">Last 90 Days</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="performance">Performance</TabsTrigger>
            <TabsTrigger value="distribution">Distribution</TabsTrigger>
            <TabsTrigger value="trends">Trends</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            {/* Key Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <Target className="h-6 w-6 text-blue-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Total Tasks</p>
                    <p className="text-2xl font-bold text-gray-900">{metrics.totalTasks}</p>
                  </div>
                </div>
              </Card>

              <Card className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-green-100 rounded-lg">
                    <CheckCircle2 className="h-6 w-6 text-green-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Completed</p>
                    <p className="text-2xl font-bold text-gray-900">{metrics.completedTasks}</p>
                  </div>
                </div>
              </Card>

              <Card className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-red-100 rounded-lg">
                    <Clock className="h-6 w-6 text-red-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Overdue</p>
                    <p className="text-2xl font-bold text-gray-900">{metrics.overdueTasks}</p>
                  </div>
                </div>
              </Card>

              <Card className="p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-purple-100 rounded-lg">
                    <TrendingUp className="h-6 w-6 text-purple-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Completion Rate</p>
                    <p className="text-2xl font-bold text-gray-900">{metrics.completionRate.toFixed(1)}%</p>
                  </div>
                </div>
              </Card>
            </div>

            {/* Tasks by Column */}
            <Card className="p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Tasks by Column</h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={metrics.tasksByColumn}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="count" fill="#3B82F6" />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </TabsContent>

          <TabsContent value="performance" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Tasks by Project */}
              <Card className="p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Tasks by Project</h3>
                {metrics.tasksByProject.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={metrics.tasksByProject}
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        dataKey="count"
                        label={({ name, count }) => `${name}: ${count}`}
                      >
                        {metrics.tasksByProject.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color || COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <BarChart3 className="h-12 w-12 mx-auto mb-3 opacity-50" />
                    <p>No project data available</p>
                  </div>
                )}
              </Card>

              {/* Tasks by Owner */}
              <Card className="p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Tasks by Owner</h3>
                {metrics.tasksByOwner.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={metrics.tasksByOwner}
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        dataKey="count"
                        label={({ name, count }) => `${name}: ${count}`}
                      >
                        {metrics.tasksByOwner.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color || COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
                    <p>No owner data available</p>
                  </div>
                )}
              </Card>
            </div>

            {/* Performance Summary */}
            <Card className="p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Performance Summary</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-600">{metrics.averageTasksPerColumn.toFixed(1)}</div>
                  <div className="text-sm text-gray-600">Avg Tasks per Column</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-green-600">{metrics.completionRate.toFixed(1)}%</div>
                  <div className="text-sm text-gray-600">Completion Rate</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-red-600">{metrics.overdueTasks}</div>
                  <div className="text-sm text-gray-600">Overdue Tasks</div>
                </div>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="distribution" className="space-y-6">
            {/* Due Date Distribution */}
            <Card className="p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Due Date Distribution</h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={metrics.dueDateDistribution}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="range" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="count" fill="#8B5CF6" />
                </BarChart>
              </ResponsiveContainer>
            </Card>

            {/* Project and Owner Lists */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Project Performance</h3>
                <div className="space-y-3">
                  {metrics.tasksByProject.map((project, index) => (
                    <div key={project.name} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div 
                          className="w-4 h-4 rounded-full"
                          style={{ backgroundColor: project.color || COLORS[index % COLORS.length] }}
                        />
                        <span className="font-medium">{project.name}</span>
                      </div>
                      <Badge variant="secondary">{project.count} tasks</Badge>
                    </div>
                  ))}
                  {metrics.tasksByProject.length === 0 && (
                    <p className="text-gray-500 text-center py-4">No projects with tasks</p>
                  )}
                </div>
              </Card>

              <Card className="p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Owner Performance</h3>
                <div className="space-y-3">
                  {metrics.tasksByOwner.map((owner, index) => (
                    <div key={owner.name} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div 
                          className="w-6 h-6 rounded-full flex items-center justify-center"
                          style={{ backgroundColor: owner.color || COLORS[index % COLORS.length] }}
                        >
                          <span className="text-white text-xs font-medium">
                            {owner.name.split(" ").map(n => n[0]).join("").toUpperCase()}
                          </span>
                        </div>
                        <span className="font-medium">{owner.name}</span>
                      </div>
                      <Badge variant="secondary">{owner.count} tasks</Badge>
                    </div>
                  ))}
                  {metrics.tasksByOwner.length === 0 && (
                    <p className="text-gray-500 text-center py-4">No owners with tasks</p>
                  )}
                </div>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="trends" className="space-y-6">
            {/* Task Creation/Completion Trends */}
            <Card className="p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Task Trends (Last 7 Days)</h3>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={metrics.taskTrends}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="created" stroke="#3B82F6" strokeWidth={2} name="Created" />
                  <Line type="monotone" dataKey="completed" stroke="#10B981" strokeWidth={2} name="Completed" />
                </LineChart>
              </ResponsiveContainer>
            </Card>

            {/* Insights */}
            <Card className="p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Key Insights</h3>
              <div className="space-y-4">
                <div className="flex items-start space-x-3 p-4 bg-blue-50 rounded-lg">
                  <TrendingUp className="h-5 w-5 text-blue-600 mt-0.5" />
                  <div>
                    <p className="font-medium text-blue-900">Productivity Trend</p>
                    <p className="text-sm text-blue-700">
                      {metrics.completionRate >= 75 
                        ? "Excellent completion rate! Your team is performing well."
                        : metrics.completionRate >= 50
                        ? "Good completion rate with room for improvement."
                        : "Consider reviewing task allocation and deadlines."
                      }
                    </p>
                  </div>
                </div>

                {metrics.overdueTasks > 0 && (
                  <div className="flex items-start space-x-3 p-4 bg-red-50 rounded-lg">
                    <Clock className="h-5 w-5 text-red-600 mt-0.5" />
                    <div>
                      <p className="font-medium text-red-900">Overdue Tasks Alert</p>
                      <p className="text-sm text-red-700">
                        You have {metrics.overdueTasks} overdue task{metrics.overdueTasks !== 1 ? 's' : ''}. 
                        Consider reviewing priorities and deadlines.
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex items-start space-x-3 p-4 bg-green-50 rounded-lg">
                  <CheckCircle2 className="h-5 w-5 text-green-600 mt-0.5" />
                  <div>
                    <p className="font-medium text-green-900">Team Balance</p>
                    <p className="text-sm text-green-700">
                      Tasks are {metrics.tasksByOwner.length > 0 ? 'distributed among ' + metrics.tasksByOwner.length + ' team members' : 'ready for assignment'}.
                      {metrics.averageTasksPerColumn < 5 
                        ? " Good workflow balance across columns."
                        : " Consider breaking down larger tasks for better flow."
                      }
                    </p>
                  </div>
                </div>
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}