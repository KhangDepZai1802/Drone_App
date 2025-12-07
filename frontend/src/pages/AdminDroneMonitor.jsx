import React, { useState, useEffect, useRef } from 'react';
import { Plane, Battery, Navigation, Activity, AlertCircle, CheckCircle } from 'lucide-react';

const AdminDroneMonitor = () => {
  const [activeDeliveries, setActiveDeliveries] = useState([]);
  const [selectedDelivery, setSelectedDelivery] = useState(null);
  const [loading, setLoading] = useState(true);
  const mapRef = useRef(null);
  const markersRef = useRef({});

  // Initialize map
  useEffect(() => {
    if (!window.L) {
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.onload = () => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
        initializeMap();
      };
      document.head.appendChild(script);
    } else {
      initializeMap();
    }
  }, []);

  const initializeMap = () => {
    if (mapRef.current || !window.L) return;

    mapRef.current = window.L.map('admin-map').setView([10.762622, 106.660172], 12);

    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(mapRef.current);
  };

  // Fetch active deliveries
  useEffect(() => {
    fetchActiveDeliveries();
    const interval = setInterval(fetchActiveDeliveries, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchActiveDeliveries = async () => {
    try {
      const response = await fetch('http://localhost:8005/admin/active-deliveries', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setActiveDeliveries(data);
        updateMapMarkers(data);
      }
    } catch (error) {
      console.error('Error fetching deliveries:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateMapMarkers = (deliveries) => {
    if (!mapRef.current || !window.L) return;

    // Clear old markers
    Object.values(markersRef.current).forEach(marker => marker.remove());
    markersRef.current = {};

    // Add new markers
    deliveries.forEach(delivery => {
      const color = getStatusColor(delivery.status);
      
      const icon = window.L.divIcon({
        className: 'custom-drone-marker',
        html: `
          <div style="
            background: ${color};
            border: 3px solid white;
            border-radius: 50%;
            width: 50px;
            height: 50px;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 4px 8px rgba(0,0,0,0.3);
            animation: pulse 2s infinite;
            cursor: pointer;
          ">
            <span style="font-size: 28px;">🚁</span>
          </div>
          <div style="
            background: white;
            padding: 4px 8px;
            border-radius: 4px;
            font-size: 11px;
            font-weight: bold;
            margin-top: 4px;
            text-align: center;
            box-shadow: 0 2px 4px rgba(0,0,0,0.2);
          ">
            #${delivery.drone_id}
          </div>
        `,
        iconSize: [50, 70],
        iconAnchor: [25, 35]
      });

      const marker = window.L.marker([delivery.latitude, delivery.longitude], { icon })
        .addTo(mapRef.current)
        .on('click', () => setSelectedDelivery(delivery));

      markersRef.current[delivery.order_id] = marker;
    });

    // Fit bounds to show all drones
    if (deliveries.length > 0) {
      const bounds = window.L.latLngBounds(
        deliveries.map(d => [d.latitude, d.longitude])
      );
      mapRef.current.fitBounds(bounds, { padding: [50, 50] });
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      taking_off: '#f59e0b',
      in_flight: '#3b82f6',
      landing: '#f97316',
      idle: '#6b7280'
    };
    return colors[status] || '#6b7280';
  };

  const getStatusText = (status) => {
    const texts = {
      taking_off: 'Đang cất cánh',
      in_flight: 'Đang bay',
      landing: 'Đang hạ cánh',
      idle: 'Nghỉ'
    };
    return texts[status] || status;
  };

  const getBatteryColor = (level) => {
    if (level > 50) return 'text-green-600';
    if (level > 20) return 'text-yellow-600';
    return 'text-red-600';
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin text-6xl mb-4">🚁</div>
          <p className="text-gray-600 font-medium">Đang tải dữ liệu drone...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Activity size={40} />
              <div>
                <h1 className="text-3xl font-bold">Drone Monitor</h1>
                <p className="text-indigo-100">Theo dõi tất cả drone đang hoạt động</p>
              </div>
            </div>
            
            <div className="bg-white/10 backdrop-blur-sm rounded-xl px-6 py-4">
              <div className="text-sm text-indigo-100 mb-1">Drone đang bay</div>
              <div className="text-4xl font-bold">{activeDeliveries.length}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Map */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-xl shadow-lg overflow-hidden">
              <div className="p-4 bg-gray-50 border-b flex items-center justify-between">
                <h2 className="font-bold text-gray-800 flex items-center gap-2">
                  <Navigation size={20} />
                  Bản đồ real-time
                </h2>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse" />
                  <span>Live</span>
                </div>
              </div>
              <div id="admin-map" className="h-[600px]" />
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white rounded-xl shadow-md p-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="bg-blue-100 p-2 rounded-lg">
                    <Plane className="text-blue-600" size={24} />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Đang bay</p>
                    <p className="text-2xl font-bold text-gray-800">
                      {activeDeliveries.filter(d => d.status === 'in_flight').length}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-md p-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="bg-green-100 p-2 rounded-lg">
                    <CheckCircle className="text-green-600" size={24} />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Khỏe mạnh</p>
                    <p className="text-2xl font-bold text-gray-800">
                      {activeDeliveries.filter(d => d.battery > 20).length}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Active Deliveries List */}
            <div className="bg-white rounded-xl shadow-lg overflow-hidden">
              <div className="p-4 bg-gray-50 border-b">
                <h2 className="font-bold text-gray-800">Danh sách giao hàng</h2>
              </div>
              
              <div className="max-h-[500px] overflow-y-auto">
                {activeDeliveries.length === 0 ? (
                  <div className="p-8 text-center text-gray-500">
                    <Plane size={48} className="mx-auto mb-3 opacity-30" />
                    <p>Không có drone nào đang bay</p>
                  </div>
                ) : (
                  <div className="divide-y">
                    {activeDeliveries.map((delivery) => (
                      <button
                        key={delivery.order_id}
                        onClick={() => setSelectedDelivery(delivery)}
                        className={`w-full p-4 text-left hover:bg-gray-50 transition ${
                          selectedDelivery?.order_id === delivery.order_id ? 'bg-blue-50' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <div className="font-bold text-gray-800 mb-1">
                              Đơn #{delivery.order_id}
                            </div>
                            <div className="text-sm text-gray-600">
                              Drone #{delivery.drone_id}
                            </div>
                          </div>
                          <div className={`px-3 py-1 rounded-full text-xs font-bold ${
                            delivery.status === 'in_flight' ? 'bg-blue-100 text-blue-700' :
                            delivery.status === 'taking_off' ? 'bg-yellow-100 text-yellow-700' :
                            'bg-orange-100 text-orange-700'
                          }`}>
                            {getStatusText(delivery.status)}
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <span className="text-gray-500">Độ cao:</span>
                            <div className="font-semibold">{delivery.altitude.toFixed(0)}m</div>
                          </div>
                          <div>
                            <span className="text-gray-500">Tốc độ:</span>
                            <div className="font-semibold">{delivery.speed.toFixed(1)}m/s</div>
                          </div>
                          <div>
                            <span className="text-gray-500">Pin:</span>
                            <div className={`font-semibold ${getBatteryColor(delivery.battery)}`}>
                              {delivery.battery.toFixed(0)}%
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 pt-3 border-t text-xs text-gray-500">
                          Cập nhật: {new Date(delivery.timestamp).toLocaleTimeString('vi-VN')}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Selected Delivery Details */}
            {selectedDelivery && (
              <div className="bg-gradient-to-br from-purple-500 to-indigo-600 text-white rounded-xl shadow-lg p-6">
                <h3 className="font-bold text-lg mb-4 flex items-center gap-2">
                  <Plane size={20} />
                  Chi tiết Drone #{selectedDelivery.drone_id}
                </h3>

                <div className="space-y-3">
                  <div className="bg-white/10 backdrop-blur-sm rounded-lg p-3">
                    <div className="text-sm opacity-80 mb-1">Đơn hàng</div>
                    <div className="text-xl font-bold">#{selectedDelivery.order_id}</div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white/10 backdrop-blur-sm rounded-lg p-3">
                      <div className="text-sm opacity-80 mb-1">Vị trí</div>
                      <div className="text-xs font-mono">
                        {selectedDelivery.latitude.toFixed(5)}, {selectedDelivery.longitude.toFixed(5)}
                      </div>
                    </div>

                    <div className="bg-white/10 backdrop-blur-sm rounded-lg p-3">
                      <div className="text-sm opacity-80 mb-1">Trạng thái</div>
                      <div className="font-semibold">{getStatusText(selectedDelivery.status)}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-white/10 backdrop-blur-sm rounded-lg p-3">
                      <div className="flex items-center gap-2 mb-1">
                        <Navigation size={14} />
                        <span className="text-xs opacity-80">Độ cao</span>
                      </div>
                      <div className="font-bold">{selectedDelivery.altitude.toFixed(1)}m</div>
                    </div>

                    <div className="bg-white/10 backdrop-blur-sm rounded-lg p-3">
                      <div className="flex items-center gap-2 mb-1">
                        <Activity size={14} />
                        <span className="text-xs opacity-80">Tốc độ</span>
                      </div>
                      <div className="font-bold">{selectedDelivery.speed.toFixed(1)}m/s</div>
                    </div>

                    <div className="bg-white/10 backdrop-blur-sm rounded-lg p-3">
                      <div className="flex items-center gap-2 mb-1">
                        <Battery size={14} />
                        <span className="text-xs opacity-80">Pin</span>
                      </div>
                      <div className={`font-bold ${
                        selectedDelivery.battery < 20 ? 'text-red-300' : ''
                      }`}>
                        {selectedDelivery.battery.toFixed(0)}%
                      </div>
                    </div>
                  </div>

                  {selectedDelivery.battery < 20 && (
                    <div className="bg-red-500 rounded-lg p-3 flex items-center gap-2">
                      <AlertCircle size={20} />
                      <span className="text-sm font-semibold">Pin yếu! Cần sạc ngay</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% {
            transform: scale(1);
            opacity: 1;
          }
          50% {
            transform: scale(1.05);
            opacity: 0.9;
          }
        }
      `}</style>
    </div>
  );
};

export default AdminDroneMonitor;