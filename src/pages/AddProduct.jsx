import imageCompression from 'browser-image-compression';
import { useState, useEffect } from "react";
import axiosInstance from "../axiosInstance";
import { useNavigate } from "react-router-dom";
import InternalNavbar from "../components/InternalNavbar";
import toast from "react-hot-toast";

export default function AddProduct() {
  const [isLoading, setIsLoading] = useState(false);
const [polybagOptions, setPolybagOptions] = useState([]);

// Sales categories dropdown
const [salesCategories, setSalesCategories] = useState([]);
const [loadingSalesCategories, setLoadingSalesCategories] = useState(false);
   const [purchaseProducts, setPurchaseProducts] = useState([]);
  const [loadingPurchaseProducts, setLoadingPurchaseProducts] = useState(false);
  const [purchaseProductSearch, setPurchaseProductSearch] = useState("");
  const [showPurchaseProductDropdown, setShowPurchaseProductDropdown] = useState(false);
  const [allSalesProducts, setAllSalesProducts] = useState([]);
  const [loadingSalesProducts, setLoadingSalesProducts] = useState(false);
  const [isSearchingPurchaseProduct, setIsSearchingPurchaseProduct] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    unit: "",
    sizes: "",
    outerLength: "",
outerBreadth: "",
outerThickness: "",
    hsnCode: "",
    gstPercent: "",
    description: "",
      density: "",  // ✅ NEW: Density field
    weight: "",
    pcsPerPacket: "",
    polybagSize: "",
    conversion: "",
    salesCategory: "",
    volumePerPiece: "",
    // ✅ NEW: Non-Thermocol product fields
    isNonThermocol: false,
    linkedPurchaseProductId: "",
    tradingConversion: "",
  });

  const [images, setImages] = useState([]);
  const [internalImages, setInternalImages] = useState([]);
  const [additionalImages1, setAdditionalImages1] = useState([]);
  const [additionalImages2, setAdditionalImages2] = useState([]);
  const [drawings, setDrawings] = useState([]);
  // ✅ NEW: Dry Weight Image
  const [dryWeightImages, setDryWeightImages] = useState([]);
  const navigate = useNavigate();

// Fetch polybag products on component mount
useEffect(() => {
  const fetchPolybagProducts = async () => {
    try {
      const response = await axiosInstance.get("/purchase-products/category/Lifafa Polythene bags for Packing");
      setPolybagOptions(response.data);
    } catch (error) {
      console.error("Failed to fetch polybag products:", error);
    }
  };
  fetchPolybagProducts();
}, []);

// Fetch Sales Categories from Settings
useEffect(() => {
  const fetchSalesCategories = async () => {
    setLoadingSalesCategories(true);

    try {
      const response = await axiosInstance.get("/customers/settings/categories");

      if (response.data.success) {
        setSalesCategories(response.data.categories || []);
      }
    } catch (error) {
      console.error("Failed to fetch sales categories:", error);
      toast.error("Failed to load sales categories");
    } finally {
      setLoadingSalesCategories(false);
    }
  };

  fetchSalesCategories();
}, []);

  // ✅ NEW: Fetch purchase products when non-thermocol checkbox is checked
  useEffect(() => {
    if (formData.isNonThermocol) {
      fetchPurchaseProducts();
    }
  }, [formData.isNonThermocol]);

  // ✅ NEW: Fetch all sales products for dropdown
  useEffect(() => {
    fetchAllSalesProducts();
  }, []);

  const calculatedVolume =
  Number(formData.outerLength) > 0 &&
  Number(formData.outerBreadth) > 0 &&
  Number(formData.outerThickness) > 0
    ? (
        (Number(formData.outerLength) *
          Number(formData.outerBreadth) *
          Number(formData.outerThickness)) /
        1000000000
      )
    : 0;

const generatedSize =
  Number(formData.outerLength) > 0 &&
  Number(formData.outerBreadth) > 0 &&
  Number(formData.outerThickness) > 0
    ? `${formData.outerLength} x ${formData.outerBreadth} x ${formData.outerThickness}`
    : "";

  const fetchAllSalesProducts = async () => {
    setLoadingSalesProducts(true);
    try {
      const response = await axiosInstance.get("/products-multer/all-products");
      setAllSalesProducts(response.data);
    } catch (error) {
      console.error("Failed to fetch sales products:", error);
    } finally {
      setLoadingSalesProducts(false);
    }
  };

  const fetchPurchaseProducts = async () => {
    setLoadingPurchaseProducts(true);
    try {
      const response = await axiosInstance.get("/purchase-products/purchase-products-all");
      setPurchaseProducts(response.data);
    } catch (error) {
      console.error("Failed to fetch purchase products:", error);
      toast.error("Failed to load purchase products");
    } finally {
      setLoadingPurchaseProducts(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({ 
      ...prev, 
      [name]: type === 'checkbox' ? checked : value 
    }));
  };

  // Normal images compression
  const handleImageChange = async (e) => {
    const files = Array.from(e.target.files);
    const compressed = [];

    for (const file of files) {
      const options = { maxSizeMB: 0.5, maxWidthOrHeight: 1024, useWebWorker: true };
      const compressedFile = await imageCompression(file, options);
      const renamedFile = new File([compressedFile], file.name, { type: compressedFile.type });
      compressed.push(renamedFile);
    }

    setImages((prev) => [...prev, ...compressed].slice(0, 5));
  };

  // Internal images & PDFs
  const handleInternalChange = async (e) => {
    const files = Array.from(e.target.files);
    const processed = [];

    for (const file of files) {
      if (file.type.startsWith("image/")) {
        const options = { maxSizeMB: 0.5, maxWidthOrHeight: 1024, useWebWorker: true };
        const compressedFile = await imageCompression(file, options);
        const renamedFile = new File([compressedFile], file.name, { type: compressedFile.type });
        processed.push(renamedFile);
      } else {
        processed.push(file);
      }
    }

    setInternalImages((prev) => [...prev, ...processed].slice(0, 5));
  };

  // Additional images 1
  const handleAdditionalImages1Change = async (e) => {
    const files = Array.from(e.target.files);
    const compressed = [];

    for (const file of files) {
      if (file.type.startsWith("image/")) {
        const options = { maxSizeMB: 0.5, maxWidthOrHeight: 1024, useWebWorker: true };
        const compressedFile = await imageCompression(file, options);
        const renamedFile = new File([compressedFile], file.name, { type: compressedFile.type });
        compressed.push(renamedFile);
      } else {
        compressed.push(file);
      }
    }

    setAdditionalImages1((prev) => [...prev, ...compressed].slice(0, 5));
  };

  // Additional images 2
  const handleAdditionalImages2Change = async (e) => {
    const files = Array.from(e.target.files);
    const compressed = [];

    for (const file of files) {
      if (file.type.startsWith("image/")) {
        const options = { maxSizeMB: 0.5, maxWidthOrHeight: 1024, useWebWorker: true };
        const compressedFile = await imageCompression(file, options);
        const renamedFile = new File([compressedFile], file.name, { type: compressedFile.type });
        compressed.push(renamedFile);
      } else {
        compressed.push(file);
      }
    }

    setAdditionalImages2((prev) => [...prev, ...compressed].slice(0, 5));
  };

  const handleRemoveImage = (idx) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleRemoveInternal = (idx) => {
    setInternalImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleRemoveAdditional1 = (idx) => {
    setAdditionalImages1((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleRemoveAdditional2 = (idx) => {
    setAdditionalImages2((prev) => prev.filter((_, i) => i !== idx));
  };


const handleSubmit = async (e) => {
  e.preventDefault();
  setIsLoading(true);

  const data = new FormData();

  // Calculate outer dimensions in mm
  const outerLength = Number(formData.outerLength) || 0;
  const outerBreadth = Number(formData.outerBreadth) || 0;
  const outerThickness = Number(formData.outerThickness) || 0;

  // Generate Sizes automatically
  const generatedSize =
    outerLength > 0 && outerBreadth > 0 && outerThickness > 0
      ? `${outerLength} x ${outerBreadth} x ${outerThickness}`
      : "";

  // Calculate volume in cubic meters
  // 1 m³ = 1,000,000,000 mm³
  const calculatedVolume =
    outerLength > 0 && outerBreadth > 0 && outerThickness > 0
      ? (outerLength * outerBreadth * outerThickness) / 1000000000
      : 0;

  Object.entries(formData).forEach(([key, val]) => {
    if (key === "sizes") {
      data.append(
        key,
        JSON.stringify(generatedSize ? [generatedSize] : [])
      );
    } else if (key === "volumePerPiece") {
      data.append(key, calculatedVolume);
    } else if (key === "density") {
      data.append(key, val ? parseFloat(val) : 0);
    } else if (key === "weight") {
      const weightInKg = val ? parseFloat(val) / 1000 : "";
      data.append(key, weightInKg);
    } else if (key === "pcsPerPacket") {
      data.append(key, val ? parseInt(val) : 0);
    } else if (key === "conversion") {
      data.append(key, val ? parseFloat(val) : 0);
    } else if (key === "tradingConversion") {
      data.append(key, val ? parseFloat(val) : 0);
    } else if (key === "isNonThermocol") {
      data.append(key, val);
    } else {
      data.append(key, val);
    }
  });

  // Upload product images
  images.forEach((file) => data.append("images", file));
  internalImages.forEach((file) => data.append("internalImages", file));
  additionalImages1.forEach((file) => data.append("additionalImages1", file));
  additionalImages2.forEach((file) => data.append("additionalImages2", file));
  drawings.forEach((file) => data.append("drawings", file));

  // Dry Weight Images
  dryWeightImages.forEach((file) => data.append("dryWeightImages", file));

  try {
    await axiosInstance.post("/products-multer", data, {
      headers: { "Content-Type": "multipart/form-data" },
    });

    toast.success("Product added successfully!");
    navigate("/dashboard");
  } catch (err) {
    console.error("Product addition failed", err);
    const message = err.response?.data?.error || "Failed to add product";
    toast.error(message);
  } finally {
    setIsLoading(false);
  }
};


  // Handle drawings upload (2D/3D drawings)
  const handleDrawingsChange = async (e) => {
    const files = Array.from(e.target.files);
    const processed = [];

    for (const file of files) {
      const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg'];
      const isStepFile = file.name.toLowerCase().endsWith('.step');
      
      if (allowedTypes.includes(file.type) || isStepFile) {
        if (file.type.startsWith("image/")) {
          const options = { maxSizeMB: 0.5, maxWidthOrHeight: 1024, useWebWorker: true };
          const compressedFile = await imageCompression(file, options);
          const renamedFile = new File([compressedFile], file.name, { type: compressedFile.type });
          processed.push(renamedFile);
        } else {
          processed.push(file);
        }
      } else {
        toast.error(`${file.name} is not a supported drawing format. Please upload PDF, JPEG, or STEP files.`);
      }
    }

    setDrawings((prev) => [...prev, ...processed].slice(0, 5));
  };

  const handleRemoveDrawing = (idx) => {
    setDrawings((prev) => prev.filter((_, i) => i !== idx));
  };

  // ✅ NEW: Dry Weight Image handler
  const handleDryWeightImagesChange = async (e) => {
    const files = Array.from(e.target.files);
    const compressed = [];

    for (const file of files) {
      if (file.type.startsWith("image/")) {
        const options = { maxSizeMB: 0.5, maxWidthOrHeight: 1024, useWebWorker: true };
        const compressedFile = await imageCompression(file, options);
        const renamedFile = new File([compressedFile], file.name, { type: compressedFile.type });
        compressed.push(renamedFile);
      } else {
        compressed.push(file);
      }
    }

    setDryWeightImages((prev) => [...prev, ...compressed].slice(0, 5));
  };

  const handleRemoveDryWeightImage = (idx) => {
    setDryWeightImages((prev) => prev.filter((_, i) => i !== idx));
  };
  return (
    <>
      <InternalNavbar />
      <div className="max-w-xl mx-auto mt-12 p-6 bg-white rounded-lg shadow-lg relative">
        <h2 className="text-3xl font-extrabold text-center mb-8 text-gray-800">
          Add New Sales Product
        </h2>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* ✅ NEW: Non-Thermocol Product Checkbox */}
          <div className="flex items-center gap-3 p-4 bg-blue-50 rounded-lg border border-blue-200">
            <input
              id="isNonThermocol"
              name="isNonThermocol"
              type="checkbox"
              checked={formData.isNonThermocol}
              onChange={handleChange}
              className="w-5 h-5"
            />
            <label htmlFor="isNonThermocol" className="font-bold text-lg text-blue-700">
              🔄 Non-Thermocol Products (Trading Products)
            </label>
          </div>

          {/* ✅ NEW: Non-Thermocol Product Fields - Only shown when checkbox is checked */}
          {formData.isNonThermocol && (
            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200 space-y-4">
              <h3 className="font-bold text-blue-700">Link to Purchase Product</h3>
              
                       <div className="relative">
                <label className="block text-gray-700 font-semibold mb-2">
                  Select Purchase Product to Link *
                </label>

                {/* Hidden required input to keep native validation working */}
                <input
                  type="text"
                  value={formData.linkedPurchaseProductId}
                  required={formData.isNonThermocol}
                  onChange={() => {}}
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden="true"
                />

                              <input
                  type="text"
                  placeholder="Search Purchase Product..."
                  value={
                    isSearchingPurchaseProduct
                      ? purchaseProductSearch
                      : (() => {
                          const selected = purchaseProducts.find(
                            (p) => p._id === formData.linkedPurchaseProductId
                          );
                          return selected
                            ? `${selected.name} ${selected.unit ? `(${selected.unit})` : ''}`
                            : "";
                        })()
                  }
                  onFocus={() => {
                    setShowPurchaseProductDropdown(true);
                    setIsSearchingPurchaseProduct(true);
                    setPurchaseProductSearch("");
                  }}
                  onChange={(e) => {
                    setPurchaseProductSearch(e.target.value);
                    setIsSearchingPurchaseProduct(true);
                    setShowPurchaseProductDropdown(true);
                  }}
                  onBlur={() =>
                    setTimeout(() => {
                      setShowPurchaseProductDropdown(false);
                      setIsSearchingPurchaseProduct(false);
                      setPurchaseProductSearch("");
                    }, 150)
                  }
                  className="w-full p-3 border border-gray-300 rounded-lg bg-white"
                />

                {showPurchaseProductDropdown && (
                  <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    {loadingPurchaseProducts ? (
                      <div className="p-3 text-gray-500">Loading products...</div>
                    ) : (
                      (() => {
                        const filtered = purchaseProducts.filter((p) =>
                          `${p.name} ${p.unit ? `(${p.unit})` : ''}`
                            .toLowerCase()
                            .includes(purchaseProductSearch.toLowerCase())
                        );
                        if (filtered.length === 0) {
                          return (
                            <div className="p-3 text-gray-500">
                              No products found
                            </div>
                          );
                        }
                        return filtered.map((product) => (
                                                  <div
                            key={product._id}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setFormData((prev) => ({
                                ...prev,
                                linkedPurchaseProductId: product._id,
                              }));
                              setPurchaseProductSearch("");
                              setIsSearchingPurchaseProduct(false);
                              setShowPurchaseProductDropdown(false);
                            }}
                            className={`p-3 cursor-pointer hover:bg-blue-50 ${
                              formData.linkedPurchaseProductId === product._id
                                ? "bg-blue-100 font-semibold"
                                : ""
                            }`}
                          >
                            {product.name} {product.unit ? `(${product.unit})` : ''}
                          </div>
                        ));
                      })()
                    )}
                  </div>
                )}

                <p className="text-sm text-gray-500 mt-1">
                  Select the purchase product whose price will be used for this sales product
                </p>
              </div>

              <div>
                <label className="block text-gray-700 font-semibold mb-2">
                  Trading Conversion (₹ per kg)
                </label>
                <input
                  type="number"
                  step="any"
                  name="tradingConversion"
                  placeholder="e.g., 1.5, 2, 0.75"
                  value={formData.tradingConversion}
                  onChange={handleChange}
                  className="w-full p-3 border border-gray-300 rounded-lg"
                />
                <p className="text-sm text-gray-500 mt-1">
                  Enter conversion rate for trading product (added to purchase price)
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="block text-gray-700 font-semibold mb-2">Product Name *</label>
            <input name="name" placeholder="Product Name" required value={formData.name} onChange={handleChange} className="w-full p-3 border border-gray-300 rounded-lg" />
          </div>

          <div>
            <label className="block text-gray-700 font-semibold mb-2">Unit *</label>
            <input name="unit" placeholder="Unit (e.g. kg)" required value={formData.unit} onChange={handleChange} className="w-full p-3 border border-gray-300 rounded-lg" />
          </div>

         {/* Outer Dimensions */}
<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
  <div>
    <label className="block text-gray-700 font-semibold mb-2">
      Outer Length (mm)
    </label>
    <input
      type="number"
      min="0"
      name="outerLength"
      value={formData.outerLength}
      onChange={handleChange}
      placeholder="Enter outer length"
      className="w-full border p-2 rounded"
    />
  </div>

  <div>
    <label className="block text-gray-700 font-semibold mb-2">
      Outer Breadth (mm)
    </label>
    <input
      type="number"
      min="0"
      name="outerBreadth"
      value={formData.outerBreadth}
      onChange={handleChange}
      placeholder="Enter outer breadth"
      className="w-full border p-2 rounded"
    />
  </div>

  <div>
    <label className="block text-gray-700 font-semibold mb-2">
      Outer Thickness (mm)
    </label>
    <input
      type="number"
      min="0"
      name="outerThickness"
      value={formData.outerThickness}
      onChange={handleChange}
      placeholder="Enter outer thickness"
      className="w-full border p-2 rounded"
    />
  </div>
</div>

{/* Generated Sizes */}
<div>
  <label className="block text-gray-700 font-semibold mb-2">
    Sizes
  </label>
  <input
    type="text"
    value={generatedSize}
    readOnly
    placeholder="Automatically generated from outer dimensions"
    className="w-full border p-2 rounded bg-gray-100"
  />
</div>

          <div>
            <label className="block text-gray-700 font-semibold mb-2">HSN Code</label>
            <input name="hsnCode" placeholder="HSN Code" value={formData.hsnCode} onChange={handleChange} className="w-full p-3 border border-gray-300 rounded-lg" />
          </div>

          <div>
            <label className="block text-gray-700 font-semibold mb-2">GST Percentage</label>
            <input name="gstPercent" placeholder="GST %" type="number" min="0" max="100" value={formData.gstPercent} onChange={handleChange} className="w-full p-3 border border-gray-300 rounded-lg" />
          </div>

         <div>
  <label className="block text-gray-700 font-semibold mb-2">Density (kg/m³)</label>
  <input 
    name="density" 
    type="number"
    step="0.01"
    min="0"
    placeholder="e.g., 15, 25, 30" 
    value={formData.density} 
    onChange={handleChange} 
    className="w-full p-3 border border-gray-300 rounded-lg"
  />
  <p className="text-sm text-gray-500 mt-1">Enter density in kg/m³ (e.g., 15 for 15 kg/m³)</p>
</div>

<div>
  <label className="block text-gray-700 font-semibold mb-2">Product Dry Weight (grams)</label>
  <input 
    name="weight" 
    type="number"
    step="1"
    min="0"
    placeholder="e.g., 500, 1000, 2500" 
    value={formData.weight} 
    onChange={handleChange} 
    className="w-full p-3 border border-gray-300 rounded-lg"
  />
  <p className="text-sm text-gray-500 mt-1">Enter weight in grams (e.g., 500 for 500g)</p>
</div>

{/* ✅ NEW: Dry Weight Image Upload */}
<div>
  <label className="block text-gray-700 font-semibold mb-2">Upload Image of Dry Weight of Product</label>
  <span className="text-sm text-gray-500 block mb-2">(Put Photo of Product on Small Kanda/Weighing Scale showing weight in gms)</span>
  <input 
    type="file" 
    accept="image/*,application/pdf" 
    multiple 
    onChange={handleDryWeightImagesChange} 
    className="w-full border rounded p-2" 
  />
  <div className="flex flex-wrap gap-4 mt-4">
    {dryWeightImages.map((file, idx) => (
      <div key={idx} className="relative w-24 h-24 border rounded-lg flex items-center justify-center text-xs shadow overflow-hidden">
        {file.type === "application/pdf" ? (
          <span className="text-red-600 font-semibold">📄 PDF</span>
        ) : (
          <img src={URL.createObjectURL(file)} alt={`Dry Weight ${idx + 1}`} className="w-full h-full object-cover" />
        )}
        <button type="button" onClick={() => handleRemoveDryWeightImage(idx)} className="absolute top-1 right-1 bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center">&times;</button>
      </div>
    ))}
  </div>
</div>

          <div>
            <label className="block text-gray-700 font-semibold mb-2">No. of Pieces in 1 Packet</label>
             <input 
              name="pcsPerPacket" 
              type="number"
              step="1"
              min="0"
              placeholder="e.g., 10, 20, 50" 
              value={formData.pcsPerPacket} 
              onChange={handleChange} 
              className="w-full p-3 border border-gray-300 rounded-lg"
            />
            <p className="text-sm text-gray-500 mt-1">Number of pieces contained in one packet</p>
          </div>

          {/* Conversion Field */}
          <div>
            <label className="block text-gray-700 font-semibold mb-2">Conversion</label>
            <input 
              type="number"
              step="any"
              name="conversion"
              placeholder="e.g., 1.5, 2, 0.75" 
              value={formData.conversion} 
              onChange={handleChange} 
              className="w-full p-3 border border-gray-300 rounded-lg"
            />
            <p className="text-sm text-gray-500 mt-1">Supports both integer and decimal values</p>
          </div>

       {/* Sales Category Dropdown */}
<div>
  <label className="block text-gray-700 font-semibold mb-2">
    Sales Category
  </label>

  <select
    name="salesCategory"
    value={formData.salesCategory}
    onChange={handleChange}
    className="w-full p-3 border border-gray-300 rounded-lg bg-white"
  >
    <option value="">Select Sales Category</option>

    {loadingSalesCategories ? (
      <option disabled>Loading categories...</option>
    ) : (
      salesCategories.map((category, index) => (
        <option key={index} value={category}>
          {category}
        </option>
      ))
    )}
  </select>

  <p className="text-sm text-gray-500 mt-1">
    Select a category configured in Settings for sales reporting.
  </p>
</div>

         <div>
  <label className="block text-gray-700 font-semibold mb-2">
    Volume of 1 Piece (m³)
  </label>

  <input
    type="text"
    value={calculatedVolume > 0 ? calculatedVolume.toFixed(12).replace(/0+$/, "").replace(/\.$/, "") : ""}
    readOnly
    placeholder="Automatically calculated from outer dimensions"
    className="w-full border p-2 rounded bg-gray-100"
  />
</div>

          <div>
            <label className="block text-gray-700 font-semibold mb-2">Internal Description(Comments)</label>
            <textarea 
              name="description" 
              placeholder="Product Description" 
              value={formData.description} 
              onChange={handleChange} 
              rows="4"
              className="w-full p-3 border border-gray-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-gray-700 font-semibold mb-2">Size of Polybag/Lifafa Used</label>
            <select 
              name="polybagSize" 
              value={formData.polybagSize} 
              onChange={handleChange}
              className="w-full p-3 border border-gray-300 rounded-lg bg-white"
            >
              <option value="">Select Polybag Size</option>
              {polybagOptions.map((option) => (
                <option key={option._id} value={option._id}>
                  {option.name} {option.size ? `(${option.size})` : ''}
                </option>
              ))}
            </select>
            <p className="text-sm text-gray-500 mt-1">Select the polybag/lifafa size used for packing</p>
          </div>

          <label className="block text-gray-700 font-semibold mb-2">Upload Product Sheet Images (max 5)</label>
          <input type="file" accept="image/*" multiple onChange={handleImageChange} className="w-full border rounded p-2" />
          <div className="flex flex-wrap gap-4 mt-4">
            {images.map((file, idx) => (
              <div key={idx} className="relative w-24 h-24 border rounded-lg overflow-hidden shadow">
                <img src={URL.createObjectURL(file)} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover" />
                <button type="button" onClick={() => handleRemoveImage(idx)} className="absolute top-1 right-1 bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center">&times;</button>
              </div>
            ))}
          </div>

          <label className="block text-gray-700 font-semibold mb-2">Upload Internal Product Sheet Images (max 5)</label>
          <input type="file" accept="image/*,application/pdf" multiple onChange={handleInternalChange} className="w-full border rounded p-2" />
          <div className="flex flex-wrap gap-4 mt-4">
            {internalImages.map((file, idx) => (
              <div key={idx} className="relative w-24 h-24 border rounded-lg flex items-center justify-center text-xs shadow overflow-hidden">
                {file.type === "application/pdf" ? (
                  <span className="text-red-600 font-semibold">📄 PDF</span>
                ) : (
                  <img src={URL.createObjectURL(file)} alt={`Internal ${idx + 1}`} className="w-full h-full object-cover" />
                )}
                <button type="button" onClick={() => handleRemoveInternal(idx)} className="absolute top-1 right-1 bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center">&times;</button>
              </div>
            ))}
          </div>

          <label className="block font-semibold">Image of Weight per Piece/Set</label>
          <span className="text-sm">(Put Image of Product on Small Kanda/Weighing Scale)</span>
          <input type="file" accept="image/*,application/pdf" multiple onChange={handleAdditionalImages1Change} className="w-full border rounded p-2" />
          <div className="flex flex-wrap gap-4 mt-4">
            {additionalImages1.map((file, idx) => (
              <div key={idx} className="relative w-24 h-24 border rounded-lg flex items-center justify-center text-xs shadow overflow-hidden">
                {file.type === "application/pdf" ? (
                  <span className="text-red-600 font-semibold">📄 PDF</span>
                ) : (
                  <img src={URL.createObjectURL(file)} alt={`Additional1 ${idx + 1}`} className="w-full h-full object-cover" />
                )}
                <button type="button" onClick={() => handleRemoveAdditional1(idx)} className="absolute top-1 right-1 bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center">&times;</button>
              </div>
            ))}
          </div>

          <label className="block font-semibold">Product Packed Image</label>
          <span className="text-sm">(Put Image of Product Packed in Packet with Outer Dimensions of Packet mentioned on Image)</span>        
          <input type="file" accept="image/*,application/pdf" multiple onChange={handleAdditionalImages2Change} className="w-full border rounded p-2" />
          <div className="flex flex-wrap gap-4 mt-4">
            {additionalImages2.map((file, idx) => (
              <div key={idx} className="relative w-24 h-24 border rounded-lg flex items-center justify-center text-xs shadow overflow-hidden">
                {file.type === "application/pdf" ? (
                  <span className="text-red-600 font-semibold">📄 PDF</span>
                ) : (
                  <img src={URL.createObjectURL(file)} alt={`Additional2 ${idx + 1}`} className="w-full h-full object-cover" />
                )}
                <button type="button" onClick={() => handleRemoveAdditional2(idx)} className="absolute top-1 right-1 bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center">&times;</button>
              </div>
            ))}
          </div>

          {/* Drawings Upload Section */}
          <div className="mt-4">
            <label className="block text-gray-700 font-semibold mb-2">Product Drawings (2D/3D)</label>
            <span className="text-sm text-gray-500 block mb-2">Upload technical drawings in PDF, JPEG, or STEP format (max 5 files)</span>
            <input 
              type="file" 
              accept=".pdf,.jpeg,.jpg,.step" 
              multiple 
              onChange={handleDrawingsChange} 
              className="w-full border rounded p-2" 
            />
            <div className="flex flex-wrap gap-4 mt-4">
              {drawings.map((file, idx) => (
                <div key={idx} className="relative w-24 h-24 border rounded-lg flex items-center justify-center text-xs shadow overflow-hidden bg-gray-50">
                  {file.type === "application/pdf" ? (
                    <div className="text-center">
                      <span className="text-red-600 font-semibold text-2xl">📄</span>
                      <p className="text-xs mt-1 truncate w-20">{file.name.substring(0, 10)}...</p>
                    </div>
                  ) : file.name.toLowerCase().endsWith('.step') ? (
                    <div className="text-center">
                      <span className="text-blue-600 font-semibold text-2xl">📐</span>
                      <p className="text-xs mt-1 truncate w-20">{file.name.substring(0, 10)}...</p>
                    </div>
                  ) : (
                    <img src={URL.createObjectURL(file)} alt={`Drawing ${idx + 1}`} className="w-full h-full object-cover" />
                  )}
                  <button 
                    type="button" 
                    onClick={() => handleRemoveDrawing(idx)} 
                    className="absolute top-1 right-1 bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center"
                  >
                    &times;
                  </button>
                </div>
              ))}
            </div>
          </div>

          <button type="submit" disabled={isLoading} className={`w-full font-bold py-3 rounded-lg shadow ${isLoading ? "bg-blue-400" : "bg-blue-600 hover:bg-blue-700 text-white"}`}>
            {isLoading ? "Adding Product..." : "Add Product"}
          </button>
        </form>
      </div>
    </>
  );
}