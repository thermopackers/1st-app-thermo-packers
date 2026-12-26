
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosInstance from '../axiosInstance';
import InternalNavbar from '../components/InternalNavbar';
import Swal from 'sweetalert2';

// Helper function to parse roles properly
const parseUserRoles = (user) => {
  if (!user || !user.role) {
    return [];
  }

  let userRoles = [];

  if (Array.isArray(user.role)) {
    if (
      user.role.length > 0 &&
      typeof user.role[0] === 'string' &&
      user.role[0].startsWith('[')
    ) {
      try {
        userRoles = JSON.parse(user.role[0]);
      } catch (parseError) {
        userRoles = user.role;
      }
    } else {
      userRoles = user.role;
    }
  } else if (typeof user.role === 'string') {
    try {
      userRoles = JSON.parse(user.role);
    } catch (parseError) {
      userRoles = [user.role];
    }
  } else {
    userRoles = [user.role];
  }

  return userRoles;
};

const ImportantNumbers = () => {
  const [user, setUser] = useState(null);
  const [numbers, setNumbers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Existing Important Numbers states
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    number: '',
    description: '',
    visibleToRoles: []
  });

  // New employee contact-sharing states
  const [employees, setEmployees] = useState([]);
  const [configurations, setConfigurations] = useState([]);
  const [visibleEmployees, setVisibleEmployees] = useState([]);

  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [selectedViewerIds, setSelectedViewerIds] = useState([]);

  const [sharingLoading, setSharingLoading] = useState(false);
  const [savingSharing, setSavingSharing] = useState(false);

  const navigate = useNavigate();

  const roles = [
    'admin',
    'accounts',
    'sales',
    'production',
    'dispatch',
    'packaging',
    'driver'
  ];

  const userRoles = user ? parseUserRoles(user) : [];

  const hasAdminAccess = userRoles.some(role =>
    ['admin', 'accounts'].includes(role)
  );

  // Fetch logged-in user
  useEffect(() => {
    const token = localStorage.getItem('token');

    if (!token) {
      navigate('/login');
      return;
    }

    const fetchUser = async () => {
      try {
        const res = await axiosInstance.get('/users/me', {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        setUser(res.data);
      } catch (err) {
        console.error('Failed to fetch user', err);
        navigate('/login');
      }
    };

    fetchUser();
  }, [navigate]);

  // Existing Important Numbers fetch
  useEffect(() => {
    if (user) {
      fetchNumbers();
    }
  }, [user]);

  // Fetch employee-sharing information
  useEffect(() => {
    if (user) {
      fetchEmployeeSharing();
    }
  }, [user]);

  // Existing function - unchanged
  const fetchNumbers = async () => {
    try {
      const res = await axiosInstance.get('/important-numbers');
      setNumbers(res.data);
    } catch (err) {
      console.error('Failed to fetch numbers', err);
      Swal.fire('Error', 'Failed to load important numbers', 'error');
    } finally {
      setLoading(false);
    }
  };

  // New function - fetch employee sharing data
  const fetchEmployeeSharing = async () => {
    try {
      setSharingLoading(true);

      if (hasAdminAccess) {
        const [employeeRes, configRes] = await Promise.all([
          axiosInstance.get('/shared-employee-contacts/employees'),
          axiosInstance.get('/shared-employee-contacts/configurations')
        ]);

        setEmployees(employeeRes.data || []);
        setConfigurations(configRes.data || []);
      } else {
        const res = await axiosInstance.get(
          '/shared-employee-contacts/visible'
        );

        setVisibleEmployees(res.data || []);
      }
    } catch (err) {
      console.error('Failed to load employee contact sharing:', err);

      Swal.fire(
        'Error',
        'Failed to load employee contact information.',
        'error'
      );
    } finally {
      setSharingLoading(false);
    }
  };

  // Select employee and load existing sharing configuration
  const handleEmployeeSelect = (employeeId) => {
    setSelectedEmployeeId(employeeId);

    const existingConfig = configurations.find(
      config => config.employee?._id === employeeId
    );

    if (existingConfig) {
      setSelectedViewerIds(
        (existingConfig.visibleToUsers || []).map(
          viewer => viewer._id
        )
      );
    } else {
      setSelectedViewerIds([]);
    }
  };

  // Toggle selected viewers
  const toggleViewer = (viewerId) => {
    setSelectedViewerIds(prev => {
      if (prev.includes(viewerId)) {
        return prev.filter(id => id !== viewerId);
      }

      return [...prev, viewerId];
    });
  };

  // Save employee sharing configuration
  const handleSaveSharing = async () => {
    if (!selectedEmployeeId) {
      Swal.fire('Required', 'Please select an employee first.', 'warning');
      return;
    }

    try {
      setSavingSharing(true);

      await axiosInstance.post(
        '/shared-employee-contacts/configure',
        {
          employeeId: selectedEmployeeId,
          visibleToUsers: selectedViewerIds
        }
      );

      await Swal.fire(
        'Success',
        'Employee contact visibility updated successfully.',
        'success'
      );

      await fetchEmployeeSharing();
    } catch (err) {
      console.error('Failed to save sharing configuration:', err);

      Swal.fire(
        'Error',
        err.response?.data?.message || 'Failed to update visibility.',
        'error'
      );
    } finally {
      setSavingSharing(false);
    }
  };

  // Remove an employee sharing configuration
  const handleDeleteSharing = async (id) => {
    const result = await Swal.fire({
      title: 'Remove sharing?',
      text: 'This will remove the employee contact sharing configuration.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Yes, remove it'
    });

    if (!result.isConfirmed) return;

    try {
      await axiosInstance.delete(
        `/shared-employee-contacts/${id}`
      );

      Swal.fire(
        'Deleted',
        'Sharing configuration removed successfully.',
        'success'
      );

      if (selectedEmployeeId) {
        setSelectedEmployeeId('');
        setSelectedViewerIds([]);
      }

      fetchEmployeeSharing();
    } catch (err) {
      console.error('Failed to remove sharing:', err);

      Swal.fire(
        'Error',
        'Failed to remove sharing configuration.',
        'error'
      );
    }
  };

  // Format designation
  const getDesignation = (designation) => {
    if (!designation) return 'Not specified';

    return designation;
  };

  // Existing submit function - unchanged
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      if (editingId) {
        await axiosInstance.put(
          `/important-numbers/${editingId}`,
          formData
        );

        Swal.fire(
          'Success',
          'Number updated successfully',
          'success'
        );
      } else {
        await axiosInstance.post('/important-numbers', formData);

        Swal.fire(
          'Success',
          'Number added successfully',
          'success'
        );
      }

      setFormData({
        title: '',
        number: '',
        description: '',
        visibleToRoles: []
      });

      setEditingId(null);
      fetchNumbers();
    } catch (err) {
      console.error(err);
      Swal.fire('Error', 'Operation failed', 'error');
    }
  };

  // Existing edit function - unchanged
  const handleEdit = (number) => {
    setFormData({
      title: number.title,
      number: number.number,
      description: number.description,
      visibleToRoles: number.visibleToRoles
    });

    setEditingId(number._id);
  };

  // Existing delete function - unchanged
  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: 'Are you sure?',
      text: "You won't be able to revert this!",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Yes, delete it!'
    });

    if (result.isConfirmed) {
      try {
        await axiosInstance.delete(`/important-numbers/${id}`);

        Swal.fire(
          'Deleted!',
          'Number has been deleted.',
          'success'
        );

        fetchNumbers();
      } catch (err) {
        Swal.fire(
          'Error',
          'Failed to delete number',
          'error'
        );
      }
    }
  };

  if (loading) {
    return (
      <>
        <InternalNavbar />

        <div className="min-h-screen flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
        </div>
      </>
    );
  }

  return (
    <>
      <InternalNavbar />

      <div className="min-h-screen bg-gray-50 p-4">
        <div className="max-w-6xl mx-auto">

          {/* Page Header */}
          <div className="mb-6">
            <button
              onClick={() => navigate(-1)}
              className="mb-4 inline-flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-sm text-white shadow hover:bg-slate-900"
            >
              ↩️ Back to Dashboard
            </button>

            <h1 className="text-3xl font-bold text-gray-900">
              Important Numbers & Employee Contacts
            </h1>

            <p className="text-gray-600">
              Manage important numbers and employee contact visibility.
            </p>
          </div>

          {/* ================================================== */}
          {/* EMPLOYEE CONTACT SHARING - ADMIN / ACCOUNTS */}
          {/* ================================================== */}

          {hasAdminAccess && (
            <div className="bg-white rounded-lg shadow-md p-6 mb-6">

              <div className="mb-5">
                <h2 className="text-xl font-semibold text-gray-900">
                  Employee Contact Sharing
                </h2>

                <p className="text-sm text-gray-500 mt-1">
                  Select an employee and choose which employees can view
                  their company contact details.
                </p>
              </div>

              {sharingLoading ? (
                <div className="text-center py-6 text-gray-500">
                  Loading employees...
                </div>
              ) : (
                <>
                  {/* Employee Selection */}
                  <div className="mb-6">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Select Employee
                    </label>

                    <select
                      value={selectedEmployeeId}
                      onChange={(e) =>
                        handleEmployeeSelect(e.target.value)
                      }
                      className="w-full border border-gray-300 rounded-lg p-3 bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                    >
                      <option value="">
                        -- Select an employee --
                      </option>

                      {employees.map(employee => (
                        <option
                          key={employee._id}
                          value={employee._id}
                        >
                          {employee.name}
                          {employee.designation
                            ? ` - ${employee.designation}`
                            : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Viewer Selection */}
                  {selectedEmployeeId && (
                    <>
                      <div className="border rounded-lg p-4 mb-5 bg-gray-50">

                        <h3 className="font-semibold text-gray-800 mb-1">
                          Who can view this employee's details?
                        </h3>

                        <p className="text-sm text-gray-500 mb-4">
                          Select multiple employees. Only selected users
                          will see this employee's contact information.
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">

                          {employees
                            .filter(
                              employee =>
                                employee._id !== selectedEmployeeId
                            )
                            .map(employee => {
                              const checked = selectedViewerIds.includes(
                                employee._id
                              );

                              return (
                                <label
                                  key={employee._id}
                                  className={`flex items-center gap-3 border rounded-lg p-3 cursor-pointer transition ${
                                    checked
                                      ? 'border-blue-500 bg-blue-50'
                                      : 'border-gray-200 bg-white hover:bg-gray-50'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      toggleViewer(employee._id)
                                    }
                                    className="h-4 w-4 text-blue-600 rounded"
                                  />

                                  {employee.profilePicture ? (
                                    <img
                                      src={employee.profilePicture}
                                      alt={employee.name}
                                      className="w-10 h-10 rounded-full object-cover border"
                                    />
                                  ) : (
                                    <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center text-gray-500 font-semibold">
                                      {employee.name?.charAt(0)?.toUpperCase() || '?'}
                                    </div>
                                  )}

                                  <div className="min-w-0">
                                    <p className="font-medium text-sm text-gray-800 truncate">
                                      {employee.name}
                                    </p>

                                    <p className="text-xs text-gray-500 truncate">
                                      {getDesignation(employee.designation)}
                                    </p>
                                  </div>
                                </label>
                              );
                            })}
                        </div>

                        <div className="mt-4 text-sm text-gray-600">
                          <strong>{selectedViewerIds.length}</strong>{' '}
                          employee(s) selected.
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleSaveSharing}
                        disabled={savingSharing}
                        className="bg-blue-600 text-white px-5 py-2.5 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {savingSharing
                          ? 'Saving...'
                          : 'Save Contact Visibility'}
                      </button>
                    </>
                  )}

                  {!selectedEmployeeId && employees.length === 0 && (
                    <p className="text-center text-gray-500 py-4">
                      No employees found.
                    </p>
                  )}
                </>
              )}

              {/* Existing Sharing Configurations */}
              <div className="mt-8 border-t pt-6">

                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  Employee Sharing List
                </h3>

                {configurations.length === 0 ? (
                  <p className="text-gray-500 text-sm">
                    No employee sharing configurations found.
                  </p>
                ) : (
                  <div className="space-y-3">

                    {configurations.map(config => (
                      <div
                        key={config._id}
                        className="border rounded-lg p-4 bg-white"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">

                          <div className="flex items-center gap-3">
                            {config.employee?.profilePicture ? (
                              <img
                                src={config.employee.profilePicture}
                                alt={config.employee.name}
                                className="w-11 h-11 rounded-full object-cover border"
                              />
                            ) : (
                              <div className="w-11 h-11 rounded-full bg-gray-200 flex items-center justify-center text-gray-500 font-semibold">
                                {config.employee?.name?.charAt(0)?.toUpperCase() || '?'}
                              </div>
                            )}

                            <div>
                              <p className="font-semibold text-gray-900">
                                {config.employee?.name || 'Unknown employee'}
                              </p>

                              <p className="text-sm text-gray-500">
                                {getDesignation(config.employee?.designation)}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              handleDeleteSharing(config._id)
                            }
                            className="text-red-600 hover:text-red-800 text-sm font-medium"
                          >
                            Remove Sharing
                          </button>
                        </div>

                        <div className="mt-4">
                          <p className="text-sm font-medium text-gray-700 mb-2">
                            Visible to:
                          </p>

                          {config.visibleToUsers?.length > 0 ? (
                            <div className="flex flex-wrap gap-2">
                              {config.visibleToUsers.map(viewer => (
                                <span
                                  key={viewer._id}
                                  className="text-xs bg-blue-50 text-blue-700 border border-blue-100 rounded-full px-3 py-1"
                                >
                                  {viewer.name}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="text-sm text-gray-400">
                              Not shared with anyone.
                            </p>
                          )}
                        </div>
                      </div>
                    ))}

                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================================================== */}
          {/* EMPLOYEE CONTACTS - OTHER USERS */}
          {/* ================================================== */}

          {!hasAdminAccess && (
            <div className="bg-white rounded-lg shadow-md p-6 mb-6">

              <h2 className="text-xl font-semibold text-gray-900 mb-2">
                Employee Contact Directory
              </h2>

              <p className="text-sm text-gray-500 mb-5">
                Contact details shared with you.
              </p>

              {sharingLoading ? (
                <div className="text-center py-6 text-gray-500">
                  Loading contacts...
                </div>
              ) : visibleEmployees.length === 0 ? (
                <p className="text-center text-gray-500 py-8">
                  No employee contacts have been shared with you yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">

                  {visibleEmployees.map(employee => (
                    <div
                      key={employee._id}
                      className="border rounded-xl p-5 bg-gray-50 hover:shadow-md transition"
                    >

                      {/* Photo and Name */}
                      <div className="flex items-center gap-3 mb-4">

                        {employee.profilePicture ? (
                          <img
                            src={employee.profilePicture}
                            alt={employee.name}
                            className="w-16 h-16 rounded-full object-cover border-2 border-white shadow"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-xl font-bold">
                            {employee.name?.charAt(0)?.toUpperCase() || '?'}
                          </div>
                        )}

                        <div className="min-w-0">
                          <h3 className="font-semibold text-gray-900 text-lg">
                            {employee.name}
                          </h3>

                          <p className="text-sm text-blue-600">
                            {getDesignation(employee.designation)}
                          </p>
                        </div>
                      </div>

                      {/* Company Email */}
                      <div className="flex items-start gap-2 mb-3">
                        <span className="text-gray-400">✉</span>

                        <div className="min-w-0">
                          <p className="text-xs text-gray-500">
                            Company Email
                          </p>

                          {employee.email ? (
                            <a
                              href={`mailto:${employee.email}`}
                              className="text-sm text-blue-600 hover:underline break-all"
                            >
                              {employee.email}
                            </a>
                          ) : (
                            <p className="text-sm text-gray-400">
                              Not available
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Company Phone */}
                      <div className="flex items-start gap-2">
                        <span className="text-gray-400">☎</span>

                        <div className="min-w-0">
                          <p className="text-xs text-gray-500">
                            Company Phone
                          </p>

                          {employee.phone ? (
                            <a
                              href={`tel:${employee.phone}`}
                              className="text-sm text-blue-600 hover:underline"
                            >
                              {employee.phone}
                            </a>
                          ) : (
                            <p className="text-sm text-gray-400">
                              Not available
                            </p>
                          )}
                        </div>
                      </div>

                    </div>
                  ))}

                </div>
              )}
            </div>
          )}

          {/* ================================================== */}
          {/* EXISTING IMPORTANT NUMBERS FORM */}
          {/* ================================================== */}

          {hasAdminAccess && (
            <div className="bg-white rounded-lg shadow-md p-6 mb-6">

              <h2 className="text-xl font-semibold mb-4">
                {editingId ? 'Edit Number' : 'Add New Number'}
              </h2>

              <form
                onSubmit={handleSubmit}
                className="space-y-4"
              >

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Title *
                    </label>

                    <input
                      type="text"
                      required
                      value={formData.title}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          title: e.target.value
                        })
                      }
                      className="mt-1 block w-full border border-gray-300 rounded-md p-2"
                      placeholder="e.g., Emergency Contact"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Number *
                    </label>

                    <input
                      type="text"
                      required
                      value={formData.number}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          number: e.target.value
                        })
                      }
                      className="mt-1 block w-full border border-gray-300 rounded-md p-2"
                      placeholder="e.g., +91 9876543210"
                    />
                  </div>

                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Description
                  </label>

                  <textarea
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        description: e.target.value
                      })
                    }
                    className="mt-1 block w-full border border-gray-300 rounded-md p-2"
                    placeholder="Optional description"
                    rows="2"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Visible To Roles *
                  </label>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">

                    {roles.map(role => (
                      <label
                        key={role}
                        className="flex items-center"
                      >
                        <input
                          type="checkbox"
                          checked={formData.visibleToRoles.includes(role)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setFormData({
                                ...formData,
                                visibleToRoles: [
                                  ...formData.visibleToRoles,
                                  role
                                ]
                              });
                            } else {
                              setFormData({
                                ...formData,
                                visibleToRoles:
                                  formData.visibleToRoles.filter(
                                    r => r !== role
                                  )
                              });
                            }
                          }}
                          className="mr-2"
                        />

                        <span className="text-sm capitalize">
                          {role}
                        </span>
                      </label>
                    ))}

                  </div>
                </div>

                <div className="flex gap-2">

                  <button
                    type="submit"
                    className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
                  >
                    {editingId ? 'Update' : 'Add'} Number
                  </button>

                  {editingId && (
                    <button
                      type="button"
                      onClick={() => {
                        setFormData({
                          title: '',
                          number: '',
                          description: '',
                          visibleToRoles: []
                        });

                        setEditingId(null);
                      }}
                      className="bg-gray-300 text-gray-700 px-4 py-2 rounded-md hover:bg-gray-400"
                    >
                      Cancel
                    </button>
                  )}

                </div>

              </form>
            </div>
          )}

          {/* ================================================== */}
          {/* EXISTING IMPORTANT NUMBERS LIST */}
          {/* ================================================== */}

          <div className="bg-white rounded-lg shadow-md p-6">

            <h2 className="text-xl font-semibold mb-4">
              {hasAdminAccess
                ? 'All Important Numbers'
                : 'Numbers Visible to You'
              }
            </h2>

            {numbers.length === 0 ? (
              <p className="text-gray-500 text-center py-8">
                No numbers found
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">

                {numbers.map(number => (
                  <div
                    key={number._id}
                    className="border rounded-lg p-4 bg-gray-50"
                  >

                    <div className="flex justify-between items-start mb-2">

                      <h3 className="font-semibold text-lg">
                        {number.title}
                      </h3>

                      {hasAdminAccess && (
                        <div className="flex gap-1">

                          <button
                            onClick={() => handleEdit(number)}
                            className="text-blue-600 hover:text-blue-800"
                          >
                            ✏️
                          </button>

                          <button
                            onClick={() => handleDelete(number._id)}
                            className="text-red-600 hover:text-red-800"
                          >
                            🗑️
                          </button>

                        </div>
                      )}

                    </div>

                    <p className="text-2xl font-bold text-blue-600 mb-2">
                      {number.number}
                    </p>

                    {number.description && (
                      <p className="text-gray-600 text-sm mb-2">
                        {number.description}
                      </p>
                    )}

                    <div className="text-xs text-gray-500">
                      Visible to:{' '}
                      {(number.visibleToRoles || []).join(', ')}
                    </div>

                  </div>
                ))}

              </div>
            )}

          </div>

        </div>
      </div>
    </>
  );
};

export default ImportantNumbers;
