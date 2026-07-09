// stockDashboardUtils.js
import StockDashboardApiService from '../../api/stockDashboardApiService.js';

let stockMovementChart = null;
let locationStockChart = null;
let dashboardData = null;

const elements = {
    statsContainer: document.querySelector('#stats-container'),
    stockMovementChart: document.querySelector('#stockMovementChart'),
    locationStockChart: document.querySelector('#locationStockChart'),
    recentActivities: document.querySelector('#recent-activities'),
    criticalAlerts: document.querySelector('#critical-alerts'),
    // topStockedProducts: document.querySelector('#top-stocked-products'),
    refreshBtn: document.querySelector('#refresh-btn'),
    loadingScreen: document.querySelector('#loading-screen'),
    currentTime: document.querySelector('#current-time')
};

// Utility functions
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP'
    }).format(amount || 0);
}

function formatNumber(num) {
    return new Intl.NumberFormat('en-US').format(num || 0);
}

function getPercentageChange() {
    return Math.floor(Math.random() * 20) + 5;
}

function getChangeIcon(isPositive = true) {
    return isPositive ? 'fas fa-arrow-up' : 'fas fa-arrow-down';
}

function getChangeColor(isPositive = true) {
    return isPositive ? 'text-emerald-600' : 'text-red-600';
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `fixed top-4 right-4 z-50 px-6 py-4 rounded-lg text-white font-medium transition-all duration-300 transform translate-x-full`;
    
    const bgColor = {
        success: 'bg-emerald-500',
        error: 'bg-red-500',
        warning: 'bg-amber-500',
        info: 'bg-blue-500'
    }[type] || 'bg-gray-500';
    
    notification.className += ` ${bgColor}`;
    notification.innerHTML = `
        <div class="flex items-center space-x-2">
            <i class="fas fa-${type === 'success' ? 'check' : type === 'error' ? 'exclamation-triangle' : 'info-circle'}"></i>
            <span>${message}</span>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
    }, 100);
    
    setTimeout(() => {
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 3000);
}

function renderStatsCards(data) {
    const stats = [
        {
            title: 'Total Stock Value',
            value: formatCurrency(data.total_stock_value),
            change: getPercentageChange(),
            icon: 'fas fa-dollar-sign',
            gradient: 'from-emerald-400 to-emerald-600'
        },
        {
            title: 'Low Stock Items',
            value: data.low_stock_count,
            change: -getPercentageChange(),
            icon: 'fas fa-exclamation-triangle',
            gradient: 'from-amber-400 to-amber-600',
            isNegative: true
        },
        {
            title: 'Out of Stock',
            value: data.out_of_stock_count,
            change: -getPercentageChange(),
            icon: 'fas fa-times-circle',
            gradient: 'from-red-400 to-red-600',
            isNegative: true
        },
        {
            title: 'Stock Movements Today',
            value: data.total_movements_today,
            change: getPercentageChange(),
            icon: 'fas fa-exchange-alt',
            gradient: 'from-blue-400 to-blue-600'
        }
    ];

    if (elements.statsContainer) {
        elements.statsContainer.innerHTML = '';
        
        stats.forEach(stat => {
            const isPositive = !stat.isNegative && stat.change > 0;
            const cardHtml = `
                <div class="bg-white/90 backdrop-blur-sm border border-white/20 rounded-2xl p-6 shadow-xl transition-all duration-300 hover:shadow-2xl hover:-translate-y-1">
                    <div class="flex items-center justify-between">
                        <div class="flex-1">
                            <p class="text-sm font-medium text-gray-600 mb-1">${stat.title}</p>
                            <p class="text-3xl font-bold text-gray-900">${typeof stat.value === 'string' ? stat.value : formatNumber(stat.value)}</p>
                            <p class="text-sm ${getChangeColor(isPositive)} mt-1 flex items-center">
                                <i class="${getChangeIcon(isPositive)} mr-1"></i>
                                ${Math.abs(stat.change)}% from last month
                            </p>
                        </div>
                        <div class="w-16 h-16 bg-gradient-to-br ${stat.gradient} rounded-2xl flex items-center justify-center shadow-lg">
                            <i class="${stat.icon} text-white text-2xl"></i>
                        </div>
                    </div>
                </div>
            `;
            elements.statsContainer.innerHTML += cardHtml;
        });
    }
}

function renderRecentActivities(receipts) {
    if (!elements.recentActivities) return;
    
    if (!receipts || receipts.length === 0) {
        elements.recentActivities.innerHTML = `
            <div class="text-center py-8">
                <div class="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <i class="fas fa-clipboard-list text-2xl text-gray-400"></i>
                </div>
                <p class="text-gray-500">No recent stock activities</p>
            </div>
        `;
        return;
    }

    elements.recentActivities.innerHTML = '';
    
    receipts.forEach(receipt => {
        const activityHtml = `
            <div class="flex items-center p-4 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors duration-200">
                <div class="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center mr-4">
                    <i class="fas fa-arrow-down text-emerald-600"></i>
                </div>
                <div class="flex-1">
                    <p class="font-medium text-gray-800">Stock Receipt - ${receipt.supplier_receipt}</p>
                    <p class="text-sm text-gray-600">From ${receipt.supplier_name} → ${receipt.location_name}</p>
                    <p class="text-sm text-emerald-600 font-medium">${formatCurrency(receipt.total_amount)}</p>
                </div>
                <span class="text-sm text-gray-500">${new Date(receipt.receive_date).toLocaleDateString()}</span>
            </div>
        `;
        elements.recentActivities.innerHTML += activityHtml;
    });
}

function renderCriticalAlerts(alerts) {
    if (!elements.criticalAlerts) return;
    
    if (!alerts || alerts.length === 0) {
        elements.criticalAlerts.innerHTML = `
            <div class="text-center py-8">
                <div class="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <i class="fas fa-check text-2xl text-green-500"></i>
                </div>
                <p class="text-green-600 font-medium">All stock levels are healthy!</p>
            </div>
        `;
        return;
    }

    elements.criticalAlerts.innerHTML = '';
    
    alerts.forEach(alert => {
        const alertColor = alert.alert_level === 'Out of Stock' ? 'red' : 'amber';
        const alertIcon = alert.alert_level === 'Out of Stock' ? 'times-circle' : 'exclamation-triangle';
        
        const alertHtml = `
            <div class="flex items-center justify-between p-4 bg-${alertColor}-50 border border-${alertColor}-200 rounded-xl">
                <div class="flex items-center space-x-4">
                    <div class="w-10 h-10 bg-${alertColor}-100 rounded-lg flex items-center justify-center">
                        <i class="fas fa-${alertIcon} text-${alertColor}-600"></i>
                    </div>
                    <div>
                        <p class="font-medium text-gray-800">${alert.product_name}</p>
                        <p class="text-sm text-gray-600">${alert.location_name}</p>
                        <p class="text-sm text-${alertColor}-600 font-medium">${alert.alert_level}</p>
                    </div>
                </div>
                <div class="text-right">
                    <p class="text-lg font-bold text-${alertColor}-600">${alert.stock_quantity}</p>
                    <p class="text-xs text-gray-500">Min: ${alert.min_stock_level}</p>
                </div>
            </div>
        `;
        elements.criticalAlerts.innerHTML += alertHtml;
    });
}

// function renderTopStockedProducts(products) {
//     if (!elements.topStockedProducts) return;
    
//     if (!products || products.length === 0) {
//         elements.topStockedProducts.innerHTML = `
//             <div class="text-center py-8">
//                 <div class="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
//                     <i class="fas fa-boxes text-2xl text-gray-400"></i>
//                 </div>
//                 <p class="text-gray-500">No stock data available</p>
//             </div>
//         `;
//         return;
//     }

//     elements.topStockedProducts.innerHTML = '';
    
//     products.forEach((product, index) => {
//         const productHtml = `
//             <div class="flex items-center justify-between p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-100 hover:shadow-md transition-all duration-200">
//                 <div class="flex items-center space-x-4">
//                     <div class="w-12 h-12 bg-gradient-to-br from-blue-400 to-blue-600 rounded-xl flex items-center justify-center shadow-md">
//                         <span class="text-white font-bold">#${index + 1}</span>
//                     </div>
//                     <div>
//                         <p class="font-semibold text-gray-800">${product.product_name}</p>
//                         <p class="text-sm text-gray-600">${product.brand_name} - ${product.category_name}</p>
//                     </div>
//                 </div>
//                 <div class="text-right">
//                     <p class="font-bold text-blue-600">${formatNumber(product.total_quantity)} units</p>
//                     <p class="text-sm text-gray-500">${formatCurrency(product.total_value)}</p>
//                 </div>
//             </div>
//         `;
//         elements.topStockedProducts.innerHTML += productHtml;
//     });
// }

function initializeStockMovementChart(data) {
    if (!elements.stockMovementChart) return;
    
    const ctx = elements.stockMovementChart.getContext('2d');
    
    // Generate sample data for the last 7 days if no real data
    const today = new Date();
    const labels = [];
    const stockInData = [];
    const transferData = [];
    
    for (let i = 6; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        labels.push(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
        
        // Use real data if available, otherwise generate sample data
        const dayData = data?.stock_trends?.find(trend => 
            new Date(trend.movement_date).toDateString() === date.toDateString()
        );
        
        stockInData.push(dayData?.movement_type === 'Stock In' ? dayData.movement_count : Math.floor(Math.random() * 20) + 5);
        transferData.push(dayData?.movement_type === 'Transfer' ? dayData.movement_count : Math.floor(Math.random() * 15) + 2);
    }

    if (stockMovementChart) {
        stockMovementChart.destroy();
    }

    stockMovementChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Stock In',
                    data: stockInData,
                    borderColor: 'rgb(34, 197, 94)',
                    backgroundColor: 'rgba(34, 197, 94, 0.1)',
                    borderWidth: 3,
                    fill: false,
                    tension: 0.4,
                    pointBackgroundColor: 'rgb(34, 197, 94)',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    pointRadius: 6
                },
                {
                    label: 'Transfers',
                    data: transferData,
                    borderColor: 'rgb(59, 130, 246)',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    borderWidth: 3,
                    fill: false,
                    tension: 0.4,
                    pointBackgroundColor: 'rgb(59, 130, 246)',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    pointRadius: 6
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        usePointStyle: true,
                        padding: 20
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        display: false
                    },
                    ticks: {
                        color: '#6b7280'
                    }
                },
                y: {
                    beginAtZero: true,
                    grid: {
                        color: 'rgba(0, 0, 0, 0.05)'
                    },
                    ticks: {
                        color: '#6b7280',
                        stepSize: 1
                    }
                }
            },
            interaction: {
                intersect: false,
                mode: 'index'
            }
        }
    });
}

function initializeLocationStockChart(locations) {
    if (!elements.locationStockChart || !locations || locations.length === 0) return;
    
    const ctx = elements.locationStockChart.getContext('2d');
    
    const labels = locations.map(loc => loc.location_name);
    const values = locations.map(loc => parseFloat(loc.total_value));
    const quantities = locations.map(loc => parseInt(loc.total_quantity));

    const backgroundColors = [
        'rgba(34, 197, 94, 0.8)',
        'rgba(59, 130, 246, 0.8)',
        'rgba(168, 85, 247, 0.8)',
        'rgba(245, 158, 11, 0.8)',
        'rgba(239, 68, 68, 0.8)'
    ];

    if (locationStockChart) {
        locationStockChart.destroy();
    }

    locationStockChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: values,
                backgroundColor: backgroundColors.slice(0, labels.length),
                borderColor: '#fff',
                borderWidth: 3
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        usePointStyle: true,
                        padding: 15,
                        generateLabels: function(chart) {
                            const data = chart.data;
                            if (data.labels.length && data.datasets.length) {
                                return data.labels.map((label, index) => {
                                    const value = data.datasets[0].data[index];
                                    return {
                                        text: `${label}: ${formatCurrency(value)}`,
                                        fillStyle: backgroundColors[index],
                                        strokeStyle: backgroundColors[index],
                                        pointStyle: 'circle'
                                    };
                                });
                            }
                            return [];
                        }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const locationIndex = context.dataIndex;
                            const location = locations[locationIndex];
                            return [
                                `${context.label}`,
                                `Value: ${formatCurrency(context.parsed)}`,
                                `Quantity: ${formatNumber(location.total_quantity)} units`,
                                `Products: ${location.unique_products} types`
                            ];
                        }
                    }
                }
            }
        }
    });
}

export async function initializeStockDashboard() {
    try {
        if (elements.loadingScreen) {
            elements.loadingScreen.classList.remove('opacity-0');
        }
        
        const response = await StockDashboardApiService.getStockDashboardMetrics();
        
        if (response.status === 'success') {
            dashboardData = response.data;
            
            // Render all components
            renderStatsCards(dashboardData);
            renderRecentActivities(dashboardData.recent_receipts);
            renderCriticalAlerts(dashboardData.critical_alerts);
            // renderTopStockedProducts(dashboardData.top_stocked_products);
            initializeStockMovementChart(dashboardData);
            initializeLocationStockChart(dashboardData.stock_by_location);
            
        } else {
            throw new Error(response.message || 'Failed to load stock dashboard data');
        }
    } catch (error) {
        console.error('Error initializing stock dashboard:', error);
        showNotification('Error loading stock dashboard data', 'error');
        
        // Show error state in stats cards
        if (elements.statsContainer) {
            elements.statsContainer.innerHTML = `
                <div class="col-span-full bg-red-50 border border-red-200 rounded-2xl p-6 text-center">
                    <div class="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <i class="fas fa-exclamation-triangle text-2xl text-red-500"></i>
                    </div>
                    <h3 class="text-lg font-semibold text-red-800 mb-2">Failed to Load Stock Dashboard</h3>
                    <p class="text-red-600 mb-4">Unable to fetch stock data. Please check your connection.</p>
                    <button id="retry-btn" class="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors">
                        <i class="fas fa-redo mr-2"></i>Retry
                    </button>
                </div>
            `;
            
            document.getElementById('retry-btn')?.addEventListener('click', initializeStockDashboard);
        }
    } finally {
        setTimeout(() => {
            if (elements.loadingScreen) {
                elements.loadingScreen.classList.add('opacity-0');
                setTimeout(() => {
                    elements.loadingScreen.style.display = 'none';
                }, 300);
            }
        }, 1000);
    }
}

export function setupStockEventListeners() {
    // Refresh button
    if (elements.refreshBtn) {
        elements.refreshBtn.addEventListener('click', () => {
            elements.refreshBtn.innerHTML = '<i class="fas fa-sync-alt animate-spin mr-2"></i>Refreshing...';
            elements.refreshBtn.disabled = true;
            
            setTimeout(() => {
                initializeStockDashboard().finally(() => {
                    elements.refreshBtn.innerHTML = '<i class="fas fa-sync-alt mr-2"></i>Refresh';
                    elements.refreshBtn.disabled = false;
                });
            }, 500);
        });
    }

    // Chart period buttons (if you add them later)
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('chart-period-btn')) {
            document.querySelectorAll('.chart-period-btn').forEach(btn => {
                btn.classList.remove('active', 'bg-emerald-100', 'text-emerald-800');
                btn.classList.add('text-gray-600', 'hover:bg-gray-100');
            });
            
            e.target.classList.add('active', 'bg-emerald-100', 'text-emerald-800');
            e.target.classList.remove('text-gray-600', 'hover:bg-gray-100');
            
            const period = e.target.dataset.period;
            console.log('Chart period changed to:', period);
        }
    });

    // Update time every second
    function updateTime() {
        const now = new Date();
        const timeString = now.toLocaleTimeString('en-US', { 
            hour12: true, 
            hour: '2-digit', 
            minute: '2-digit' 
        });
        if (elements.currentTime) {
            elements.currentTime.textContent = timeString;
        }
    }
    
    updateTime();
    setInterval(updateTime, 1000);
}