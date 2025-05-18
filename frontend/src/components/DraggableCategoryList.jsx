import React from 'react';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';

const DraggableCategoryList = ({ categories, onDragEnd, selectedCategoryId, onSelectCategory }) => {
  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <Droppable droppableId="categories" direction="horizontal">
        {(provided) => (
          <div
            className="category-carousel"
            ref={provided.innerRef}
            {...provided.droppableProps}
            style={{ display: 'flex', overflowX: 'auto', padding: '8px' }}
          >
            {categories.map((category, index) => (
              <Draggable key={category.categoryid} draggableId={category.categoryid.toString()} index={index}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.draggableProps}
                    {...provided.dragHandleProps}
                    className={`category-item ${selectedCategoryId === category.categoryid ? 'selected' : ''}`}
                    onClick={() => onSelectCategory(category.categoryid)}
                    style={{
                      userSelect: 'none',
                      margin: '0 8px',
                      padding: '8px',
                      borderRadius: '4px',
                      background: snapshot.isDragging ? '#f0f0f0' : 'white',
                      boxShadow: snapshot.isDragging ? '0 2px 8px rgba(0,0,0,0.2)' : 'none',
                      ...provided.draggableProps.style,
                      cursor: 'pointer',
                      minWidth: '120px',
                      textAlign: 'center',
                    }}
                  >
                    {category.category_image ? (
                      <img
                        src={`${import.meta.env.VITE_BACKEND_URL}/uploads/categories/${category.category_image}`}
                        alt={category.categories}
                        className={`category-image ${category.special === 1 ? 'special-category-image' : ''}`}
                        style={{ width: '100%', height: '80px', objectFit: 'cover', borderRadius: '4px' }}
                      />
                    ) : (
                      <div className="category-placeholder" style={{ height: '80px', lineHeight: '80px' }}>
                        No Image
                      </div>
                    )}
                    <div className="category-name" style={{ marginTop: '4px' }}>{category.categories}</div>
                  </div>
                )}
              </Draggable>
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </DragDropContext>
  );
};

export default DraggableCategoryList;
