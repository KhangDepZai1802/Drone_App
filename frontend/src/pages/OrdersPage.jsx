import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Package, Clock, CheckCircle, XCircle, Plane, Ban, MapPin, Eye } from 'lucide-react';
import { orderApi } from '../api';

const OrdersPage = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drones, setDrones] = useState([]);
  const [showDroneModal, setShowDroneModal] = useState(false);
  const [selectedDrone, setSelectedDrone] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchOrders();
    fetchDrones();
    // Auto refresh every 10 seconds
    const interval = setInterval(fetchOrders, 10000);
    return () => clearInterval(interval);
  }, []);

  const fetchOrders = async () => {
    try {
      console.log('📦 Fetching orders...');
      const res = await orderApi.get('/orders');
      console.log('✅ Orders fetched:', res.data);
      setOrders(res.data);
      setError(null);
    } catch (error) {
      console.error('❌ Error fetching orders:', error);
      setError(error.response?.data?.detail || 'Không thể tải đơn hàng');
      toast.error('Không thể tải danh sách đơn hàng');
    } finally {
      setLoading(false);
    }
  };

  const fetchDrones = async () => {
    try {
      const res = await orderApi.get('/drones');
      setDrones(res.data);
    } catch (error) {
      console.debug('No drones available:', error);
    }
  };

  const cancelOrder = async (orderId) => {
    if (!window.confirm('Bạn có chắc muốn hủy đơn hàng này?')) return;
    
    try {
      await orderApi.put(`/orders/${orderId}/status`, { status: 'cancelled' });
      toast.success('✅ Đã hủy đơn hàng', { autoClose: 2000 });
      fetchOrders();
    } catch (error) {
      toast.error('❌ Không thể hủy đơn. ' + (error.response?.data?.detail || ''), { autoClose: 2000 });
    }
  };

  const getStatusConfig = (status) => {
    const configs = {
      waiting_confirmation: { text: 'Chờ xác nhận', color: 'bg-yellow-100 text-yellow-800', icon: Clock },
      confirmed: { text: 'Đã xác nhận', color: 'bg-blue-100 text-blue-800', icon: CheckCircle },
      preparing: { text: 'Đang chuẩn bị', color: 'bg-purple-100 text-purple-800', icon: Package },
      ready: { text: 'Sẵn sàng', color: 'bg-green-100 text-green-800', icon: CheckCircle },
      in_delivery: { text: 'Đang giao', color: 'bg-indigo-100 text-indigo-800', icon: Plane },
      delivered: { text: 'Đã giao', color: 'bg-green-100 text-green-800', icon: CheckCircle },
      cancelled: { text: 'Đã hủy', color: 'bg-red-100 text-red-800', icon: XCircle },
      rejected: { text: 'Bị từ chối', color: 'bg-red-100 text-red-800', icon: XCircle }
    };
    return configs[status] || configs.waiting_confirmation;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin text-6xl mb-4">⏳</div>
          <p className="text-gray-600">Đang tải đơn hàng...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <XCircle size={100} className="mx-auto mb-4 text-red-300" />
          <h2 className="text-2xl font-bold mb-2 text-gray-800">Có lỗi xảy ra</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={() => {
              setLoading(true);
              fetchOrders();
            }}
            className="bg-rose-500 text-white px-6 py-3 rounded-lg hover:bg-rose-600"
          >
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="min-h-screen bg-gray-50 py-10">
        <div className="max-w-5xl mx-auto px-4">
          <div className="flex justify-between items-center mb-8">
            <h1 className="text-3xl font-bold">Đơn hàng của tôi</h1>
            <button
              onClick={fetchOrders}
              className="flex items-center gap-2 px-4 py-2 bg-white border rounded-lg hover:bg-gray-50 transition"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Làm mới
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="text-center py-20 text-gray-500">
              <Package size={100} className="mx-auto mb-4 text-gray-300" />
              <p className="text-xl mb-4">Bạn chưa có đơn hàng nào</p>
              <button
                onClick={() => navigate('/restaurants')}
                className="bg-rose-500 text-white px-6 py-3 rounded-lg hover:bg-rose-600 transition"
              >
                Đặt món ngay
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {orders.map(order => {
                const statusConfig = getStatusConfig(order.status);
                const StatusIcon = statusConfig.icon;
                const canCancel = ['waiting_confirmation', 'confirmed'].includes(order.status);
                const canTrack = order.status === 'in_delivery' && order.drone_id;
                
                return (
                  <div key={order.id} className="bg-white rounded-xl shadow-md overflow-hidden hover:shadow-lg transition">
                    {/* Header */}
                    <div className="bg-gradient-to-r from-rose-500 to-orange-400 text-white p-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <h3 className="font-bold text-lg">Đơn hàng #{order.id}</h3>
                          <p className="text-sm text-white/80">
                            {new Date(order.created_at).toLocaleString('vi-VN')}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap justify-end">
                          <div className={`px-4 py-2 rounded-full ${statusConfig.color} flex items-center gap-2`}>
                            <StatusIcon size={18} />
                            <span className="font-semibold">{statusConfig.text}</span>
                          </div>
                          
                          {canCancel && (
                            <button
                              onClick={() => cancelOrder(order.id)}
                              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-full flex items-center gap-2 transition"
                              title="Hủy đơn hàng"
                            >
                              <Ban size={18} />
                              <span className="font-semibold">Hủy</span>
                            </button>
                          )}
                          
                          {/* NÚT THEO DÕI DRONE */}
                          {canTrack && (
                            <button
                              onClick={() => navigate(`/track/${order.id}`)}
                              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-full flex items-center gap-2 transition"
                              title="Theo dõi drone"
                            >
                              <MapPin size={18} />
                              <span className="font-semibold">Theo dõi</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Body */}
                    <div className="p-6">
                      {/* Items */}
                      <div className="mb-4 space-y-2">
                        {order.items?.map((item, idx) => (
                          <div key={idx} className="flex justify-between items-center py-2 border-b last:border-0">
                            <div>
                              <span className="font-medium">{item.quantity}x {item.product_name}</span>
                            </div>
                            <span className="text-gray-600 font-semibold">
                              {new Intl.NumberFormat('vi-VN', {style: 'currency', currency: 'VND'}).format(item.price * item.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Total */}
                      <div className="flex justify-between items-center text-lg font-bold border-t-2 pt-4 mb-4">
                        <span>Tổng cộng:</span>
                        <span className="text-rose-500">
                          {new Intl.NumberFormat('vi-VN', {style: 'currency', currency: 'VND'}).format(order.total_amount)}
                        </span>
                      </div>

                      {/* Info */}
                      <div className="bg-gray-50 p-4 rounded-lg space-y-2">
                        <p className="text-sm text-gray-600 flex items-start gap-2">
                          <MapPin size={16} className="mt-0.5 text-gray-400" />
                          <span className="flex-1">
                            <span className="font-medium">Địa chỉ:</span> {order.delivery_address}
                          </span>
                        </p>
                        
                        {order.distance_km && (
                          <p className="text-sm text-gray-600 flex items-center gap-2">
                            <span className="text-gray-400">🛣️</span>
                            <span><span className="font-medium">Khoảng cách:</span> {order.distance_km.toFixed(1)} km</span>
                          </p>
                        )}
                        
                        {order.estimated_delivery_time && (
                          <p className="text-sm text-gray-600 flex items-center gap-2">
                            <Clock size={16} className="text-gray-400" />
                            <span><span className="font-medium">Dự kiến:</span> {order.estimated_delivery_time} phút</span>
                          </p>
                        )}
                        
                        {order.drone_id && (
                          <div className="flex items-center gap-2 pt-2 border-t">
                            <p className="text-sm text-green-600 font-semibold flex items-center gap-2">
                              <Plane size={18} className="text-green-600" />
                              Drone #{order.drone_id} đang giao hàng
                            </p>
                            <button 
                              onClick={() => {
                                const d = drones.find(x => x.id === order.drone_id);
                                setSelectedDrone(d || { id: order.drone_id });
                                setShowDroneModal(true);
                              }} 
                              className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                            >
                              <Eye size={14} />
                              Xem chi tiết
                            </button>
                          </div>
                        )}
                        
                        {order.rejection_reason && (
                          <p className="text-sm text-red-600 font-semibold flex items-start gap-2">
                            <XCircle size={16} className="mt-0.5" />
                            <span>Lý do từ chối: {order.rejection_reason}</span>
                          </p>
                        )}
                        
                        {order.notes && (
                          <p className="text-sm text-gray-600 flex items-start gap-2">
                            <span className="text-gray-400">📝</span>
                            <span><span className="font-medium">Ghi chú:</span> {order.notes}</span>
                          </p>
                        )}

                        {/* Status History */}
                        {order.history && order.history.length > 0 && (
                          <div className="mt-3 pt-3 border-t">
                            <h4 className="text-sm font-semibold mb-2 text-gray-700">Lịch sử trạng thái</h4>
                            <div className="space-y-2">
                              {order.history.slice(0, 3).map(h => (
                                <div key={h.id} className="flex justify-between items-start text-xs">
                                  <div className="flex-1">
                                    <div className="font-semibold text-gray-800">
                                      {h.status.replace('_', ' ').toUpperCase()}
                                    </div>
                                    <div className="text-gray-500">
                                      {h.role || 'system'} • {h.note || ''}
                                    </div>
                                  </div>
                                  <div className="text-gray-400 whitespace-nowrap ml-2">
                                    {new Date(h.changed_at).toLocaleString('vi-VN', { 
                                      month: 'short', 
                                      day: 'numeric', 
                                      hour: '2-digit', 
                                      minute: '2-digit' 
                                    })}
                                  </div>
                                </div>
                              ))}
                              {order.history.length > 3 && (
                                <p className="text-xs text-gray-400">
                                  +{order.history.length - 3} mục khác
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Drone Detail Modal */}
      {showDroneModal && selectedDrone && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Plane className="text-blue-500" size={24} />
                Drone #{selectedDrone.id}
              </h3>
              <button 
                onClick={() => setShowDroneModal(false)} 
                className="text-gray-500 hover:text-gray-700 transition"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between py-2 border-b">
                <span className="text-gray-600">Tên:</span>
                <span className="font-semibold">{selectedDrone.name || '-'}</span>
              </div>
              <div className="flex justify-between py-2 border-b">
                <span className="text-gray-600">Mô hình:</span>
                <span className="font-semibold">{selectedDrone.model || '-'}</span>
              </div>
              <div className="flex justify-between py-2 border-b">
                <span className="text-gray-600">Trạng thái:</span>
                <span className="font-semibold text-green-600">{selectedDrone.status || '-'}</span>
              </div>
              <div className="flex justify-between py-2 border-b">
                <span className="text-gray-600">Pin:</span>
                <span className="font-semibold">{selectedDrone.battery_level ? selectedDrone.battery_level + '%' : '-'}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-gray-600">Vị trí:</span>
                <span className="font-semibold text-sm">
                  {selectedDrone.current_lat && selectedDrone.current_lng
                    ? `${selectedDrone.current_lat.toFixed(5)}, ${selectedDrone.current_lng.toFixed(5)}`
                    : 'Không có'}
                </span>
              </div>
              <p className="text-xs text-gray-400 pt-2 border-t">
                (Thông tin từ Order Service)
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default OrdersPage;