import React, { useState, useEffect, useRef } from 'react';
import { MapPin, Navigation, Battery, Gauge, Clock, Package } from 'lucide-react';

const DroneTrackingMap = ({ orderId }) => {
  const [dronePosition, setDronePosition] = useState(null);
  const [orderDetails, setOrderDetails] = useState(null);
  const [status, setStatus] = useState('connecting');
  const [eta, setEta] = useState(null);
  const wsRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const pathRef = useRef(null);

  // Initialize map
  useEffect(() => {
    // Load Leaflet dynamically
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

    // Create map centered on Ho Chi Minh City
    mapRef.current = window.L.map('map').setView([10.762622, 106.660172], 13);

    // Add tile layer (OpenStreetMap)
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(mapRef.current);

    // Initialize polyline for path
    pathRef.current = window.L.polyline([], {
      color: '#3b82f6',
      weight: 3,
      opacity: 0.7,
      dashArray: '10, 10'
    }).addTo(mapRef.current);
  };

  // Fetch order details
  useEffect(() => {
    fetchOrderDetails();
  }, [orderId]);

  const fetchOrderDetails = async () => {
    try {
      const response = await fetch(`http://localhost:8000/api/orders/orders/${orderId}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      const data = await response.json();
      setOrderDetails(data);
    } catch (error) {
      console.error('Error fetching order:', error);
    }
  };

  // WebSocket connection
  useEffect(() => {
    if (!orderId) return;

    const ws = new WebSocket(`ws://localhost:8005/ws/track/${orderId}`);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('✅ WebSocket connected');
      setStatus('connected');
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      console.log('📡 Received:', data);

      if (data.type === 'initial_position' || data.type === 'position_update') {
        updateDronePosition(data);
      } else if (data.type === 'delivery_complete') {
        setStatus('delivered');
        updateDronePosition(data);
      }
    };

    ws.onerror = (error) => {
      console.error('❌ WebSocket error:', error);
      setStatus('error');
    };

    ws.onclose = () => {
      console.log('WebSocket closed');
      setStatus('disconnected');
    };

    // Heartbeat
    const heartbeat = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send('ping');
      }
    }, 30000);

    return () => {
      clearInterval(heartbeat);
      ws.close();
    };
  }, [orderId]);

  const updateDronePosition = (data) => {
    setDronePosition(data);

    if (data.eta_seconds) {
      setEta(data.eta_seconds);
    }

    if (mapRef.current && window.L) {
      const { latitude, longitude } = data;

      // Update or create drone marker
      if (markerRef.current) {
        markerRef.current.setLatLng([latitude, longitude]);
      } else {
        const droneIcon = window.L.divIcon({
          className: 'custom-drone-icon',
          html: `
            <div style="
              background: #3b82f6;
              border-radius: 50%;
              width: 40px;
              height: 40px;
              display: flex;
              align-items: center;
              justify-content: center;
              box-shadow: 0 4px 6px rgba(0,0,0,0.3);
              animation: pulse 2s infinite;
            ">
              <span style="font-size: 24px;">🚁</span>
            </div>
          `,
          iconSize: [40, 40],
          iconAnchor: [20, 20]
        });

        markerRef.current = window.L.marker([latitude, longitude], {
          icon: droneIcon
        }).addTo(mapRef.current);
      }

      // Update path
      if (pathRef.current) {
        const currentPath = pathRef.current.getLatLngs();
        currentPath.push([latitude, longitude]);
        pathRef.current.setLatLngs(currentPath);
      }

      // Add destination marker if we have order details
      if (orderDetails && orderDetails.delivery_lat && orderDetails.delivery_lng) {
        if (!window.destinationMarker) {
          const destinationIcon = window.L.divIcon({
            className: 'custom-destination-icon',
            html: `
              <div style="
                background: #10b981;
                border-radius: 50%;
                width: 30px;
                height: 30px;
                display: flex;
                align-items: center;
                justify-content: center;
                box-shadow: 0 2px 4px rgba(0,0,0,0.3);
              ">
                <span style="font-size: 20px;">📍</span>
              </div>
            `,
            iconSize: [30, 30],
            iconAnchor: [15, 15]
          });

          window.destinationMarker = window.L.marker(
            [orderDetails.delivery_lat, orderDetails.delivery_lng],
            { icon: destinationIcon }
          ).addTo(mapRef.current);
        }
      }

      // Fit bounds to show both drone and destination
      const bounds = window.L.latLngBounds([
        [latitude, longitude],
        orderDetails?.delivery_lat && orderDetails?.delivery_lng
          ? [orderDetails.delivery_lat, orderDetails.delivery_lng]
          : [latitude, longitude]
      ]);
      mapRef.current.fitBounds(bounds, { padding: [50, 50] });
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      taking_off: 'bg-yellow-500',
      in_flight: 'bg-blue-500',
      landing: 'bg-orange-500',
      delivered: 'bg-green-500',
      connecting: 'bg-gray-500',
      error: 'bg-red-500'
    };
    return colors[status] || 'bg-gray-500';
  };

  const getStatusText = (status) => {
    const texts = {
      taking_off: 'Đang cất cánh',
      in_flight: 'Đang bay tới',
      landing: 'Đang hạ cánh',
      delivered: 'Đã giao hàng',
      connecting: 'Đang kết nối...',
      error: 'Lỗi kết nối'
    };
    return texts[status] || status;
  };

  const formatETA = (seconds) => {
    if (!seconds) return '--';
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="w-full h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-md p-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Package className="text-blue-600" size={32} />
          <div>
            <h1 className="text-2xl font-bold text-gray-800">
              Theo dõi đơn hàng #{orderId}
            </h1>
            <p className="text-sm text-gray-500">Drone #{dronePosition?.drone_id || '--'}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <div className={`w-3 h-3 rounded-full ${getStatusColor(dronePosition?.status || status)} animate-pulse`} />
          <span className="font-semibold text-gray-700">
            {getStatusText(dronePosition?.status || status)}
          </span>
        </div>
      </div>

      <div className="flex-1 flex">
        {/* Map */}
        <div className="flex-1 relative">
          <div id="map" className="w-full h-full" />
          
          {/* Loading overlay */}
          {status === 'connecting' && (
            <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[1000]">
              <div className="bg-white rounded-lg p-6 text-center">
                <div className="animate-spin text-4xl mb-4">🚁</div>
                <p className="text-gray-700 font-medium">Đang kết nối với drone...</p>
              </div>
            </div>
          )}
        </div>

        {/* Info Panel */}
        <div className="w-80 bg-white border-l shadow-lg overflow-y-auto">
          <div className="p-6 space-y-6">
            {/* Status Card */}
            <div className="bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-xl p-6">
              <h3 className="text-lg font-bold mb-4">Trạng thái bay</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Navigation size={20} />
                    <span>Độ cao</span>
                  </div>
                  <span className="font-bold">{dronePosition?.altitude?.toFixed(1) || 0} m</span>
                </div>
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Gauge size={20} />
                    <span>Tốc độ</span>
                  </div>
                  <span className="font-bold">{dronePosition?.speed?.toFixed(1) || 0} m/s</span>
                </div>
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Battery size={20} />
                    <span>Pin</span>
                  </div>
                  <span className="font-bold">{dronePosition?.battery?.toFixed(1) || 100}%</span>
                </div>
                
                {eta && (
                  <div className="flex items-center justify-between border-t border-white/20 pt-3 mt-3">
                    <div className="flex items-center gap-2">
                      <Clock size={20} />
                      <span>Dự kiến</span>
                    </div>
                    <span className="font-bold text-xl">{formatETA(eta)}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Order Details */}
            {orderDetails && (
              <div className="space-y-4">
                <h3 className="font-bold text-lg text-gray-800">Thông tin đơn hàng</h3>
                
                <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Địa chỉ giao hàng</p>
                    <div className="flex items-start gap-2">
                      <MapPin size={16} className="text-green-600 mt-1" />
                      <p className="text-sm font-medium text-gray-800">
                        {orderDetails.delivery_address}
                      </p>
                    </div>
                  </div>
                  
                  {orderDetails.distance_km && (
                    <div>
                      <p className="text-xs text-gray-500 mb-1">Khoảng cách</p>
                      <p className="text-sm font-bold text-gray-800">
                        {orderDetails.distance_km.toFixed(2)} km
                      </p>
                    </div>
                  )}
                  
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Tổng tiền</p>
                    <p className="text-lg font-bold text-rose-600">
                      {orderDetails.total_amount.toLocaleString()}₫
                    </p>
                  </div>
                </div>

                {/* Items */}
                <div>
                  <h4 className="font-semibold text-gray-700 mb-3">Món ăn</h4>
                  <div className="space-y-2">
                    {orderDetails.items?.map((item, idx) => (
                      <div key={idx} className="flex justify-between text-sm bg-gray-50 p-2 rounded">
                        <span>{item.quantity}x {item.product_name}</span>
                        <span className="font-semibold">
                          {(item.price * item.quantity).toLocaleString()}₫
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add pulse animation */}
      <style>{`
        @keyframes pulse {
          0%, 100% {
            transform: scale(1);
            opacity: 1;
          }
          50% {
            transform: scale(1.1);
            opacity: 0.8;
          }
        }
      `}</style>
    </div>
  );
};

export default DroneTrackingMap;