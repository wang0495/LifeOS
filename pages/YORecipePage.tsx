import React, { useState, useEffect } from 'react';
import { Recipe, RecipeIngredient, RecipeStep, MealPlan, Meal } from '../types';
import { saveData, getData } from '../services/storageService';
import { aiRecipeCompletionService, PartialRecipe } from '../services/aiService';
import './YORecipePage.css';

const YORecipePage: React.FC = () => {
  // 视图模式：recipes（单道菜）或 mealPlans（食谱计划）
  const [viewMode, setViewMode] = useState<'recipes' | 'mealPlans'>('recipes');
  
  // 单道菜相关状态
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  
  // 食谱计划相关状态
  const [mealPlans, setMealPlans] = useState<MealPlan[]>([]);
  const [editingMealPlan, setEditingMealPlan] = useState<MealPlan | null>(null);
  
  // 模态框状态
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState<'recipe' | 'mealPlan'>('recipe');
  
  // AI补全相关状态
  const [isAICompleting, setIsAICompleting] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  
  // 单道菜表单数据
  const [formData, setFormData] = useState<{
    name: string;
    category: Recipe['category'];
    cuisine: Recipe['cuisine'];
    difficulty: Recipe['difficulty'];
    rating: number;
    ingredients: RecipeIngredient[];
    steps: RecipeStep[];
    cookingTime: number;
    servings: number;
    photos: string[];
    notes: string;
    tags: string;
    sourceUrl: string;
    nutrition: {
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber?: number;
      sugar?: number;
      sodium?: number;
    };
  }>({
    name: '',
    category: 'breakfast',
    cuisine: 'chinese',
    difficulty: 'easy',
    rating: 0,
    ingredients: [{ id: crypto.randomUUID(), name: '', quantity: '', unit: '' }],
    steps: [{ id: crypto.randomUUID(), description: '', order: 1, photo: '' }],
    cookingTime: 0,
    servings: 1,
    photos: [],
    notes: '',
    tags: '',
    sourceUrl: '',
    nutrition: {
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fiber: 0,
      sugar: 0,
      sodium: 0
    }
  });
  
  // 食谱计划表单数据
  const [mealPlanFormData, setMealPlanFormData] = useState<{
    name: string;
    type: MealPlan['type'];
    startDate: number;
    endDate: number;
    description: string;
    meals: Meal[];
    notes: string;
    tags: string;
  }>({
    name: '',
    type: 'weekly',
    startDate: Date.now(),
    endDate: Date.now() + 7 * 24 * 60 * 60 * 1000,
    description: '',
    meals: [],
    notes: '',
    tags: ''
  });

  useEffect(() => {
    const fetchData = async () => {
      // 加载单道菜数据
      const savedRecipes = await getData<Recipe[]>('recipes', []);
      setRecipes(savedRecipes);
      
      // 加载食谱计划数据
      const savedMealPlans = await getData<MealPlan[]>('mealPlans', []);
      setMealPlans(savedMealPlans);
    };
    fetchData();
  }, []);
  
  // 重置食谱计划表单
  const resetMealPlanForm = () => {
    setMealPlanFormData({
      name: '',
      type: 'weekly',
      startDate: Date.now(),
      endDate: Date.now() + 7 * 24 * 60 * 60 * 1000,
      description: '',
      meals: [],
      notes: '',
      tags: ''
    });
  };
  
  // 保存食谱计划
  const handleSaveMealPlan = async () => {
    const newMealPlan: MealPlan = {
      id: editingMealPlan?.id || crypto.randomUUID(),
      name: mealPlanFormData.name,
      type: mealPlanFormData.type,
      startDate: mealPlanFormData.startDate,
      endDate: mealPlanFormData.endDate,
      description: mealPlanFormData.description,
      meals: mealPlanFormData.meals,
      notes: mealPlanFormData.notes,
      tags: mealPlanFormData.tags.split(',').map(tag => tag.trim()).filter(tag => tag),
      createdAt: editingMealPlan?.createdAt || Date.now(),
      updatedAt: Date.now()
    };
    
    let updatedMealPlans;
    if (editingMealPlan) {
      updatedMealPlans = mealPlans.map(plan => 
        plan.id === editingMealPlan.id ? newMealPlan : plan
      );
    } else {
      updatedMealPlans = [...mealPlans, newMealPlan];
    }
    
    await saveData('mealPlans', updatedMealPlans);
    setMealPlans(updatedMealPlans);
    setIsModalOpen(false);
    resetMealPlanForm();
    setEditingMealPlan(null);
  };
  
  // 删除食谱计划
  const handleDeleteMealPlan = async (id: string) => {
    const updatedMealPlans = mealPlans.filter(plan => plan.id !== id);
    await saveData('mealPlans', updatedMealPlans);
    setMealPlans(updatedMealPlans);
  };
  
  // 编辑食谱计划
  const handleEditMealPlan = (mealPlan: MealPlan) => {
    setEditingMealPlan(mealPlan);
    setMealPlanFormData({
      name: mealPlan.name,
      type: mealPlan.type,
      startDate: mealPlan.startDate,
      endDate: mealPlan.endDate,
      description: mealPlan.description,
      meals: [...mealPlan.meals],
      notes: mealPlan.notes,
      tags: mealPlan.tags.join(', ')
    });
    setModalType('mealPlan');
    setIsModalOpen(true);
  };
  
  // 添加食谱计划
  const handleAddMealPlan = () => {
    setEditingMealPlan(null);
    resetMealPlanForm();
    setModalType('mealPlan');
    setIsModalOpen(true);
  };
  
  // 添加餐次到食谱计划
  const addMeal = () => {
    setMealPlanFormData(prev => ({
      ...prev,
      meals: [...prev.meals, {
        id: crypto.randomUUID(),
        date: prev.startDate,
        type: 'breakfast',
        recipes: [],
        notes: ''
      }]
    }));
  };
  
  // 移除餐次
  const removeMeal = (id: string) => {
    setMealPlanFormData(prev => ({
      ...prev,
      meals: prev.meals.filter(meal => meal.id !== id)
    }));
  };
  
  // 更新餐次信息
  const updateMeal = (id: string, field: keyof Meal, value: any) => {
    setMealPlanFormData(prev => ({
      ...prev,
      meals: prev.meals.map(meal => 
        meal.id === id ? { ...meal, [field]: value } : meal
      )
    }));
  };
  
  // 添加食谱到餐次
  const addRecipeToMeal = (mealId: string) => {
    setMealPlanFormData(prev => ({
      ...prev,
      meals: prev.meals.map(meal => {
        if (meal.id === mealId) {
          return {
            ...meal,
            recipes: [...meal.recipes, {
              recipeId: '',
              quantity: 1
            }]
          };
        }
        return meal;
      })
    }));
  };
  
  // 移除餐次中的食谱
  const removeRecipeFromMeal = (mealId: string, index: number) => {
    setMealPlanFormData(prev => ({
      ...prev,
      meals: prev.meals.map(meal => {
        if (meal.id === mealId) {
          return {
            ...meal,
            recipes: meal.recipes.filter((_, i) => i !== index)
          };
        }
        return meal;
      })
    }));
  };
  
  // 更新餐次中的食谱
  const updateMealRecipe = (mealId: string, index: number, field: 'recipeId' | 'quantity', value: string | number) => {
    setMealPlanFormData(prev => ({
      ...prev,
      meals: prev.meals.map(meal => {
        if (meal.id === mealId) {
          const updatedRecipes = [...meal.recipes];
          updatedRecipes[index] = { ...updatedRecipes[index], [field]: value };
          return {
            ...meal,
            recipes: updatedRecipes
          };
        }
        return meal;
      })
    }));
  };

  const handleSaveRecipe = async () => {
    try {
      const newRecipe: Recipe = {
        id: editingRecipe?.id || crypto.randomUUID(),
        ...formData,
        tags: formData.tags.split(',').map(tag => tag.trim()).filter(tag => tag),
        createdAt: editingRecipe?.createdAt || Date.now(),
        updatedAt: Date.now()
      };

      let updatedRecipes;
      if (editingRecipe) {
        updatedRecipes = recipes.map(recipe => 
          recipe.id === editingRecipe.id ? newRecipe : recipe
        );
      } else {
        updatedRecipes = [...recipes, newRecipe];
      }

      await saveData('recipes', updatedRecipes);
      setRecipes(updatedRecipes);
      setIsModalOpen(false);
      resetForm();
    } catch (error) {
      console.error('保存食谱失败:', error);
      alert('保存食谱失败，请稍后重试');
    }
  };

  const handleDeleteRecipe = async (id: string) => {
    const updatedRecipes = recipes.filter(recipe => recipe.id !== id);
    await saveData('recipes', updatedRecipes);
    setRecipes(updatedRecipes);
  };

  const handleEditRecipe = (recipe: Recipe) => {
    setEditingRecipe(recipe);
    setFormData({
      name: recipe.name,
      category: recipe.category,
      cuisine: recipe.cuisine,
      difficulty: recipe.difficulty,
      rating: recipe.rating,
      ingredients: recipe.ingredients,
      steps: recipe.steps,
      cookingTime: recipe.cookingTime,
      servings: recipe.servings,
      photos: recipe.photos,
      notes: recipe.notes,
      tags: recipe.tags.join(', '),
      sourceUrl: recipe.sourceUrl,
      nutrition: recipe.nutrition || {
        calories: 0,
        protein: 0,
        carbs: 0,
        fat: 0,
        fiber: 0,
        sugar: 0,
        sodium: 0
      }
    });
    setIsModalOpen(true);
  };

  const handleAddRecipe = () => {
    setEditingRecipe(null);
    resetForm();
    setIsModalOpen(true);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      category: 'breakfast',
      cuisine: 'chinese',
      difficulty: 'easy',
      rating: 0,
      ingredients: [{ id: crypto.randomUUID(), name: '', quantity: '', unit: '' }],
      steps: [{ id: crypto.randomUUID(), description: '', order: 1, photo: '' }],
      cookingTime: 0,
      servings: 1,
      photos: [],
      notes: '',
      tags: '',
      sourceUrl: '',
      nutrition: {
        calories: 0,
        protein: 0,
        carbs: 0,
        fat: 0,
        fiber: 0,
        sugar: 0,
        sodium: 0
      }
    });
  };

  const addIngredient = () => {
    setFormData(prev => ({
      ...prev,
      ingredients: [...prev.ingredients, { id: crypto.randomUUID(), name: '', quantity: '', unit: '' }]
    }));
  };

  const removeIngredient = (id: string) => {
    setFormData(prev => ({
      ...prev,
      ingredients: prev.ingredients.filter(ingredient => ingredient.id !== id)
    }));
  };

  const updateIngredient = (id: string, field: keyof RecipeIngredient, value: string) => {
    setFormData(prev => ({
      ...prev,
      ingredients: prev.ingredients.map(ingredient => 
        ingredient.id === id ? { ...ingredient, [field]: value } : ingredient
      )
    }));
  };

  const addStep = () => {
    setFormData(prev => ({
      ...prev,
      steps: [...prev.steps, { 
        id: crypto.randomUUID(), 
        description: '', 
        order: prev.steps.length + 1, 
        photo: '' 
      }]
    }));
  };

  const removeStep = (id: string) => {
    setFormData(prev => ({
      ...prev,
      steps: prev.steps.filter(step => step.id !== id)
        .map((step, index) => ({ ...step, order: index + 1 }))
    }));
  };

  const updateStep = (id: string, field: keyof RecipeStep, value: string | number) => {
    setFormData(prev => ({
      ...prev,
      steps: prev.steps.map(step => 
        step.id === id ? { ...step, [field]: value } : step
      )
    }));
  };

  // AI补全食谱逻辑
  const handleAICompleteRecipe = async () => {
    // 重置错误状态
    setAiError(null);
    
    // 验证必要数据是否已填写
    if (!formData.name.trim()) {
      setAiError('请先输入食谱名称');
      return;
    }
    
    const hasValidIngredients = formData.ingredients.some(ingredient => 
      ingredient.name.trim() && ingredient.quantity.trim() && ingredient.unit.trim()
    );
    
    if (!hasValidIngredients) {
      setAiError('请先填写至少一种食材的完整信息（名称、数量、单位）');
      return;
    }
    
    try {
      setIsAICompleting(true);
      
      // 准备部分食谱数据
      const partialRecipe: PartialRecipe = {
        name: formData.name,
        ingredients: formData.ingredients.filter(ingredient => 
          ingredient.name.trim() && ingredient.quantity.trim() && ingredient.unit.trim()
        ),
        category: formData.category,
        cuisine: formData.cuisine
      };
      
      // 调用AI补全服务
      const completedRecipe = await aiRecipeCompletionService.completeRecipe(partialRecipe);
      
      // 将补全数据填充到表单中
      setFormData(prev => ({
        ...prev,
        cookingTime: completedRecipe.cookingTime,
        difficulty: completedRecipe.difficulty,
        servings: completedRecipe.servings,
        nutrition: completedRecipe.nutrition,
        tags: completedRecipe.tags.join(', '),
        steps: completedRecipe.steps,
        rating: completedRecipe.rating
      }));
    } catch (error) {
      console.error('AI补全失败:', error);
      setAiError('AI补全失败，请稍后重试');
    } finally {
      setIsAICompleting(false);
    }
  };

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, index) => (
      <span 
        key={index} 
        className={`star ${index < rating ? 'filled' : ''}`}
        onClick={() => setFormData(prev => ({ ...prev, rating: index + 1 }))}
      >
        ★
      </span>
    ));
  };

  return (
    <div className="yo-recipe-page">
      <header className="page-header">
        <h1>YO食谱管理器</h1>
        
        {/* 视图切换 */}
        <div className="view-toggle">
          <button 
            className={`toggle-button ${viewMode === 'recipes' ? 'active' : ''}`}
            onClick={() => setViewMode('recipes')}
          >
            单道菜
          </button>
          <button 
            className={`toggle-button ${viewMode === 'mealPlans' ? 'active' : ''}`}
            onClick={() => setViewMode('mealPlans')}
          >
            食谱计划
          </button>
        </div>
        
        <div className="header-stats">
          {viewMode === 'recipes' ? (
            <div className="stat-card">
              <h3>食谱总数</h3>
              <p className="stat-value">{recipes.length}</p>
            </div>
          ) : (
            <div className="stat-card">
              <h3>食谱计划总数</h3>
              <p className="stat-value">{mealPlans.length}</p>
            </div>
          )}
        </div>
      </header>

      <main className="page-content">
        <div className="action-bar">
          {viewMode === 'recipes' ? (
            <button className="primary-button" onClick={handleAddRecipe}>
              添加食谱
            </button>
          ) : (
            <button className="primary-button" onClick={handleAddMealPlan}>
              添加食谱计划
            </button>
          )}
        </div>

        {/* 单道菜视图 */}
        {viewMode === 'recipes' && (
          <div className="recipes-grid">
            {recipes.map(recipe => (
              <div key={recipe.id} className="recipe-card">
                <div className="recipe-header">
                  <h3>{recipe.name}</h3>
                  <div className="recipe-meta">
                    <span className="recipe-category-badge" data-category={recipe.category}>
                      {recipe.category}
                    </span>
                    <span className="recipe-difficulty-badge" data-difficulty={recipe.difficulty}>
                      {recipe.difficulty}
                    </span>
                  </div>
                </div>
                
                <div className="recipe-rating">
                  {renderStars(recipe.rating)}
                </div>
                
                <div className="recipe-details">
                  <div className="detail-item">
                    <span className="detail-label">烹饪时间:</span>
                    <span className="detail-value">{recipe.cookingTime}分钟</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">份量:</span>
                    <span className="detail-value">{recipe.servings}人</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">菜系:</span>
                    <span className="detail-value">{recipe.cuisine}</span>
                  </div>
                  <div className="recipe-nutrition">
                    <div className="nutrition-item">
                      <span className="nutrition-label">卡路里:</span>
                      <span className="nutrition-value">{recipe.nutrition?.calories || 0} kcal</span>
                    </div>
                    <div className="nutrition-item">
                      <span className="nutrition-label">蛋白质:</span>
                      <span className="nutrition-value">{recipe.nutrition?.protein || 0} g</span>
                    </div>
                    <div className="nutrition-item">
                      <span className="nutrition-label">碳水:</span>
                      <span className="nutrition-value">{recipe.nutrition?.carbs || 0} g</span>
                    </div>
                    <div className="nutrition-item">
                      <span className="nutrition-label">脂肪:</span>
                      <span className="nutrition-value">{recipe.nutrition?.fat || 0} g</span>
                    </div>
                  </div>
                  <div className="recipe-tags">
                    {recipe.tags.slice(0, 3).map((tag, index) => (
                      <span key={index} className="tag">{tag}</span>
                    ))}
                    {recipe.tags.length > 3 && (
                      <span className="tag more-tags">+{recipe.tags.length - 3}</span>
                    )}
                  </div>
                </div>
                
                <div className="recipe-actions">
                  <button 
                    className="secondary-button" 
                    onClick={() => handleEditRecipe(recipe)}
                  >
                    编辑
                  </button>
                  <button 
                    className="danger-button" 
                    onClick={() => handleDeleteRecipe(recipe.id)}
                  >
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        
        {/* 食谱计划视图 */}
        {viewMode === 'mealPlans' && (
          <div className="meal-plans-grid">
            {mealPlans.map(mealPlan => (
              <div key={mealPlan.id} className="meal-plan-card">
                <div className="meal-plan-header">
                  <h3>{mealPlan.name}</h3>
                  <div className="meal-plan-meta">
                    <span className="meal-plan-type-badge" data-type={mealPlan.type}>
                      {mealPlan.type === 'daily' ? '每日' : mealPlan.type === 'weekly' ? '每周' : '每月'}
                    </span>
                    <span className="meal-plan-dates">
                      {new Date(mealPlan.startDate).toLocaleDateString()} - {new Date(mealPlan.endDate).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                
                <div className="meal-plan-details">
                  <div className="detail-item">
                    <span className="detail-label">餐次数量:</span>
                    <span className="detail-value">{mealPlan.meals.length}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">描述:</span>
                    <span className="detail-value">{mealPlan.description || '无描述'}</span>
                  </div>
                  <div className="meal-plan-tags">
                    {mealPlan.tags.slice(0, 3).map((tag, index) => (
                      <span key={index} className="tag">{tag}</span>
                    ))}
                    {mealPlan.tags.length > 3 && (
                      <span className="tag more-tags">+{mealPlan.tags.length - 3}</span>
                    )}
                  </div>
                </div>
                
                <div className="meal-plan-actions">
                  <button 
                    className="secondary-button" 
                    onClick={() => handleEditMealPlan(mealPlan)}
                  >
                    编辑
                  </button>
                  <button 
                    className="danger-button" 
                    onClick={() => handleDeleteMealPlan(mealPlan.id)}
                  >
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {isModalOpen && (
        <div className="modal-overlay">
          <div className={`modal-content ${modalType === 'recipe' ? 'recipe-modal' : 'meal-plan-modal'}`}>
            {/* 单道菜编辑模态框 */}
            {modalType === 'recipe' && (
              <>
                <div className="modal-header">
                  <h2>{editingRecipe ? '编辑食谱' : '添加食谱'}</h2>
                  <button 
                    className="close-button" 
                    onClick={() => setIsModalOpen(false)}
                  >
                    ×
                  </button>
                </div>
                <div className="ai-complete-hint">
                  <p>💡 提示：输入食谱名称和至少一种食材后，点击「AI智能补全」按钮，即可自动生成完整食谱信息</p>
                </div>
                
                <div className="modal-body">
                  <form className="recipe-form">
                    <div className="form-group">
                      <label htmlFor="name">食谱名称</label>
                      <input
                        type="text"
                        id="name"
                        value={formData.name}
                        onChange={(e) => setFormData({...formData, name: e.target.value})}
                        required
                      />
                    </div>
                    
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="category">分类</label>
                        <select
                          id="category"
                          value={formData.category}
                          onChange={(e) => setFormData({...formData, category: e.target.value as Recipe['category']})}
                          required
                        >
                          <option value="breakfast">早餐</option>
                          <option value="lunch">午餐</option>
                          <option value="dinner">晚餐</option>
                          <option value="snack">小吃</option>
                          <option value="drink">饮料</option>
                        </select>
                      </div>
                      
                      <div className="form-group">
                        <label htmlFor="cuisine">菜系</label>
                        <select
                          id="cuisine"
                          value={formData.cuisine}
                          onChange={(e) => setFormData({...formData, cuisine: e.target.value as Recipe['cuisine']})}
                          required
                        >
                          <option value="chinese">中餐</option>
                          <option value="western">西餐</option>
                          <option value="japanese">日餐</option>
                          <option value="korean">韩餐</option>
                          <option value="italian">意大利菜</option>
                          <option value="other">其他</option>
                        </select>
                      </div>
                    </div>
                    
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="difficulty">难度</label>
                        <select
                          id="difficulty"
                          value={formData.difficulty}
                          onChange={(e) => setFormData({...formData, difficulty: e.target.value as Recipe['difficulty']})}
                          required
                        >
                          <option value="easy">简单</option>
                          <option value="medium">中等</option>
                          <option value="hard">困难</option>
                        </select>
                      </div>
                      
                      <div className="form-group">
                        <label>评分</label>
                        <div className="rating-input">
                          {renderStars(formData.rating)}
                        </div>
                      </div>
                    </div>
                    
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="cookingTime">烹饪时间 (分钟)</label>
                        <input
                          type="number"
                          id="cookingTime"
                          value={formData.cookingTime}
                          onChange={(e) => setFormData({...formData, cookingTime: parseInt(e.target.value) || 0})}
                          min="0"
                          required
                        />
                      </div>
                      
                      <div className="form-group">
                        <label htmlFor="servings">份量</label>
                        <input
                          type="number"
                          id="servings"
                          value={formData.servings}
                          onChange={(e) => setFormData({...formData, servings: parseInt(e.target.value) || 1})}
                          min="1"
                          required
                        />
                      </div>
                    </div>
                    
                    <div className="form-section">
                      <h3>食材</h3>
                      {formData.ingredients.map((ingredient, index) => (
                        <div key={ingredient.id} className="ingredient-row">
                          <div className="form-row">
                            <div className="form-group">
                              <label>食材名称</label>
                              <input
                                type="text"
                                value={ingredient.name}
                                onChange={(e) => updateIngredient(ingredient.id, 'name', e.target.value)}
                                required
                              />
                            </div>
                            
                            <div className="form-group">
                              <label>数量</label>
                              <input
                                type="text"
                                value={ingredient.quantity}
                                onChange={(e) => updateIngredient(ingredient.id, 'quantity', e.target.value)}
                                required
                              />
                            </div>
                            
                            <div className="form-group">
                              <label>单位</label>
                              <input
                                type="text"
                                value={ingredient.unit}
                                onChange={(e) => updateIngredient(ingredient.id, 'unit', e.target.value)}
                                required
                              />
                            </div>
                            
                            <div className="form-group remove-button-container">
                              <button 
                                type="button" 
                                className="remove-button"
                                onClick={() => removeIngredient(ingredient.id)}
                                disabled={formData.ingredients.length === 1}
                              >
                                删除
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                      <button 
                        type="button" 
                        className="add-button"
                        onClick={addIngredient}
                      >
                        添加食材
                      </button>
                    </div>
                    
                    <div className="form-section">
                      <h3>烹饪步骤</h3>
                      {formData.steps.map((step, index) => (
                        <div key={step.id} className="step-row">
                          <div className="form-group">
                            <label>步骤 {step.order}</label>
                            <textarea
                              value={step.description}
                              onChange={(e) => updateStep(step.id, 'description', e.target.value)}
                              rows={3}
                              required
                            />
                          </div>
                          
                          <div className="form-row">
                            <div className="form-group">
                              <label>步骤图片 URL (可选)</label>
                              <input
                                type="url"
                                value={step.photo || ''}
                                onChange={(e) => updateStep(step.id, 'photo', e.target.value)}
                              />
                            </div>
                            
                            <div className="form-group remove-button-container">
                              <button 
                                type="button" 
                                className="remove-button"
                                onClick={() => removeStep(step.id)}
                                disabled={formData.steps.length === 1}
                              >
                                删除
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                      <button 
                        type="button" 
                        className="add-button"
                        onClick={addStep}
                      >
                        添加步骤
                      </button>
                    </div>
                    
                    <div className="form-group">
                      <label htmlFor="notes">备注</label>
                      <textarea
                        id="notes"
                        value={formData.notes}
                        onChange={(e) => setFormData({...formData, notes: e.target.value})}
                        rows={3}
                      />
                    </div>
                    
                    <div className="form-group">
                      <label htmlFor="tags">标签 (逗号分隔)</label>
                      <input
                        type="text"
                        id="tags"
                        value={formData.tags}
                        onChange={(e) => setFormData({...formData, tags: e.target.value})}
                      />
                    </div>
                    
                    <div className="form-group">
                      <label htmlFor="sourceUrl">来源 URL (可选)</label>
                      <input
                        type="url"
                        id="sourceUrl"
                        value={formData.sourceUrl}
                        onChange={(e) => setFormData({...formData, sourceUrl: e.target.value})}
                      />
                    </div>
                    
                    <div className="form-section">
                      <h3>营养信息</h3>
                      <div className="form-row">
                        <div className="form-group">
                          <label htmlFor="nutrition-calories">卡路里 (kcal)</label>
                          <input
                            type="number"
                            id="nutrition-calories"
                            value={formData.nutrition.calories}
                            onChange={(e) => setFormData({
                              ...formData,
                              nutrition: {
                                ...formData.nutrition,
                                calories: parseInt(e.target.value) || 0
                              }
                            })}
                            min="0"
                            required
                          />
                        </div>
                        
                        <div className="form-group">
                          <label htmlFor="nutrition-protein">蛋白质 (g)</label>
                          <input
                            type="number"
                            id="nutrition-protein"
                            value={formData.nutrition.protein}
                            onChange={(e) => setFormData({
                              ...formData,
                              nutrition: {
                                ...formData.nutrition,
                                protein: parseFloat(e.target.value) || 0
                              }
                            })}
                            min="0"
                            step="0.1"
                            required
                          />
                        </div>
                      </div>
                      
                      <div className="form-row">
                        <div className="form-group">
                          <label htmlFor="nutrition-carbs">碳水化合物 (g)</label>
                          <input
                            type="number"
                            id="nutrition-carbs"
                            value={formData.nutrition.carbs}
                            onChange={(e) => setFormData({
                              ...formData,
                              nutrition: {
                                ...formData.nutrition,
                                carbs: parseFloat(e.target.value) || 0
                              }
                            })}
                            min="0"
                            step="0.1"
                            required
                          />
                        </div>
                        
                        <div className="form-group">
                          <label htmlFor="nutrition-fat">脂肪 (g)</label>
                          <input
                            type="number"
                            id="nutrition-fat"
                            value={formData.nutrition.fat}
                            onChange={(e) => setFormData({
                              ...formData,
                              nutrition: {
                                ...formData.nutrition,
                                fat: parseFloat(e.target.value) || 0
                              }
                            })}
                            min="0"
                            step="0.1"
                            required
                          />
                        </div>
                      </div>
                      
                      <div className="form-row">
                        <div className="form-group">
                          <label htmlFor="nutrition-fiber">膳食纤维 (g) (可选)</label>
                          <input
                            type="number"
                            id="nutrition-fiber"
                            value={formData.nutrition.fiber || ''}
                            onChange={(e) => setFormData({
                              ...formData,
                              nutrition: {
                                ...formData.nutrition,
                                fiber: parseFloat(e.target.value) || undefined
                              }
                            })}
                            min="0"
                            step="0.1"
                          />
                        </div>
                        
                        <div className="form-group">
                          <label htmlFor="nutrition-sugar">糖分 (g) (可选)</label>
                          <input
                            type="number"
                            id="nutrition-sugar"
                            value={formData.nutrition.sugar || ''}
                            onChange={(e) => setFormData({
                              ...formData,
                              nutrition: {
                                ...formData.nutrition,
                                sugar: parseFloat(e.target.value) || undefined
                              }
                            })}
                            min="0"
                            step="0.1"
                          />
                        </div>
                      </div>
                      
                      <div className="form-row">
                        <div className="form-group">
                          <label htmlFor="nutrition-sodium">钠 (mg) (可选)</label>
                          <input
                            type="number"
                            id="nutrition-sodium"
                            value={formData.nutrition.sodium || ''}
                            onChange={(e) => setFormData({
                              ...formData,
                              nutrition: {
                                ...formData.nutrition,
                                sodium: parseInt(e.target.value) || undefined
                              }
                            })}
                            min="0"
                          />
                        </div>
                      </div>
                    </div>
                  </form>
                </div>
                
                <div className="modal-footer">
                  {/* 显示AI补全错误信息 */}
                  {aiError && (
                    <div className="ai-error-message">
                      {aiError}
                    </div>
                  )}
                  <button 
                    className="secondary-button" 
                    onClick={() => setIsModalOpen(false)}
                  >
                    取消
                  </button>
                  <button 
                    className="ai-complete-button primary-button" 
                    onClick={handleAICompleteRecipe}
                    disabled={isAICompleting}
                  >
                    {isAICompleting ? (
                      <>
                        <span className="loading-indicator">...</span> 
                        AI补全中
                      </>
                    ) : (
                      'AI智能补全'
                    )}
                  </button>
                  <button 
                    className="primary-button" 
                    onClick={handleSaveRecipe}
                  >
                    保存
                  </button>
                </div>
              </>
            )}
            
            {/* 食谱计划编辑模态框 */}
            {modalType === 'mealPlan' && (
              <>
                <div className="modal-header">
                  <h2>{editingMealPlan ? '编辑食谱计划' : '添加食谱计划'}</h2>
                  <button 
                    className="close-button" 
                    onClick={() => setIsModalOpen(false)}
                  >
                    ×
                  </button>
                </div>
                
                <div className="modal-body">
                  <form className="meal-plan-form">
                    <div className="form-group">
                      <label htmlFor="meal-plan-name">食谱计划名称</label>
                      <input
                        type="text"
                        id="meal-plan-name"
                        value={mealPlanFormData.name}
                        onChange={(e) => setMealPlanFormData({...mealPlanFormData, name: e.target.value})}
                        required
                      />
                    </div>
                    
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="meal-plan-type">计划类型</label>
                        <select
                          id="meal-plan-type"
                          value={mealPlanFormData.type}
                          onChange={(e) => setMealPlanFormData({...mealPlanFormData, type: e.target.value as MealPlan['type']})}
                          required
                        >
                          <option value="daily">每日</option>
                          <option value="weekly">每周</option>
                          <option value="monthly">每月</option>
                        </select>
                      </div>
                    </div>
                    
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="meal-plan-start-date">开始日期</label>
                        <input
                          type="date"
                          id="meal-plan-start-date"
                          value={new Date(mealPlanFormData.startDate).toISOString().split('T')[0]}
                          onChange={(e) => setMealPlanFormData({
                            ...mealPlanFormData, 
                            startDate: new Date(e.target.value).getTime()
                          })}
                          required
                        />
                      </div>
                      
                      <div className="form-group">
                        <label htmlFor="meal-plan-end-date">结束日期</label>
                        <input
                          type="date"
                          id="meal-plan-end-date"
                          value={new Date(mealPlanFormData.endDate).toISOString().split('T')[0]}
                          onChange={(e) => setMealPlanFormData({
                            ...mealPlanFormData, 
                            endDate: new Date(e.target.value).getTime()
                          })}
                          required
                        />
                      </div>
                    </div>
                    
                    <div className="form-group">
                      <label htmlFor="meal-plan-description">描述</label>
                      <textarea
                        id="meal-plan-description"
                        value={mealPlanFormData.description}
                        onChange={(e) => setMealPlanFormData({...mealPlanFormData, description: e.target.value})}
                        rows={2}
                      />
                    </div>
                    
                    <div className="form-section">
                      <div className="section-header">
                        <h3>餐次安排</h3>
                        <button 
                          type="button" 
                          className="add-button"
                          onClick={addMeal}
                        >
                          添加餐次
                        </button>
                      </div>
                      
                      {mealPlanFormData.meals.map((meal, mealIndex) => (
                        <div key={meal.id} className="meal-section">
                          <div className="meal-header">
                            <h4>餐次 {mealIndex + 1}</h4>
                            <button 
                              type="button" 
                              className="remove-button"
                              onClick={() => removeMeal(meal.id)}
                            >
                              删除餐次
                            </button>
                          </div>
                          
                          <div className="form-row">
                            <div className="form-group">
                              <label htmlFor={`meal-date-${meal.id}`}>日期</label>
                              <input
                                type="date"
                                id={`meal-date-${meal.id}`}
                                value={new Date(meal.date).toISOString().split('T')[0]}
                                onChange={(e) => updateMeal(meal.id, 'date', new Date(e.target.value).getTime())}
                                required
                              />
                            </div>
                            
                            <div className="form-group">
                              <label htmlFor={`meal-type-${meal.id}`}>餐次类型</label>
                              <select
                                id={`meal-type-${meal.id}`}
                                value={meal.type}
                                onChange={(e) => updateMeal(meal.id, 'type', e.target.value as Meal['type'])}
                                required
                              >
                                <option value="breakfast">早餐</option>
                                <option value="lunch">午餐</option>
                                <option value="dinner">晚餐</option>
                                <option value="snack">小吃</option>
                              </select>
                            </div>
                          </div>
                          
                          <div className="form-group">
                            <label htmlFor={`meal-notes-${meal.id}`}>备注</label>
                            <textarea
                              id={`meal-notes-${meal.id}`}
                              value={meal.notes}
                              onChange={(e) => updateMeal(meal.id, 'notes', e.target.value)}
                              rows={2}
                            />
                          </div>
                          
                          {/* 食谱关联 */}
                          <div className="recipes-section">
                            <div className="recipes-header">
                              <h5>关联食谱</h5>
                              <button 
                                type="button" 
                                className="add-button small"
                                onClick={() => addRecipeToMeal(meal.id)}
                              >
                                添加食谱
                              </button>
                            </div>
                            
                            {meal.recipes.map((recipeRef, recipeIndex) => (
                              <div key={recipeIndex} className="recipe-ref-row">
                                <div className="form-row">
                                  <div className="form-group">
                                    <label>选择食谱</label>
                                    <select
                                      value={recipeRef.recipeId}
                                      onChange={(e) => updateMealRecipe(meal.id, recipeIndex, 'recipeId', e.target.value)}
                                      required
                                    >
                                      <option value="">-- 选择食谱 --</option>
                                      {recipes.map(recipe => (
                                        <option key={recipe.id} value={recipe.id}>
                                          {recipe.name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  
                                  <div className="form-group">
                                    <label>数量</label>
                                    <input
                                      type="number"
                                      value={recipeRef.quantity}
                                      onChange={(e) => updateMealRecipe(meal.id, recipeIndex, 'quantity', parseInt(e.target.value) || 1)}
                                      min="1"
                                      required
                                    />
                                  </div>
                                  
                                  <div className="form-group remove-button-container">
                                    <button 
                                      type="button" 
                                      className="remove-button small"
                                      onClick={() => removeRecipeFromMeal(meal.id, recipeIndex)}
                                    >
                                      删除
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    
                    <div className="form-group">
                      <label htmlFor="meal-plan-tags">标签 (逗号分隔)</label>
                      <input
                        type="text"
                        id="meal-plan-tags"
                        value={mealPlanFormData.tags}
                        onChange={(e) => setMealPlanFormData({...mealPlanFormData, tags: e.target.value})}
                      />
                    </div>
                    
                    <div className="form-group">
                      <label htmlFor="meal-plan-notes">计划备注</label>
                      <textarea
                        id="meal-plan-notes"
                        value={mealPlanFormData.notes}
                        onChange={(e) => setMealPlanFormData({...mealPlanFormData, notes: e.target.value})}
                        rows={3}
                      />
                    </div>
                  </form>
                </div>
                
                <div className="modal-footer">
                  <button 
                    className="secondary-button" 
                    onClick={() => setIsModalOpen(false)}
                  >
                    取消
                  </button>
                  <button 
                    className="primary-button" 
                    onClick={handleSaveMealPlan}
                  >
                    保存
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default YORecipePage;