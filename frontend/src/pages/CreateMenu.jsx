import React, { useState } from 'react';
import '../css/createMenu.css';
import UploadBanner from './UploadBanner';
import Categories from './AddCategory';
import AddMenu from './AddMenu';
import Navbar from '../components/Navbar'
const TABS = [
	{ key: 'upload', label: 'Upload Banner' },
	{ key: 'category', label: 'Add Category' },
	{ key: 'menu', label: 'Add Menu Item' }
];

const CreateMenu = () => {
	const [activeTab, setActiveTab] = useState('upload');

	const renderContent = () => {
		switch (activeTab) {
			case 'upload':
				return <UploadBanner />
			case 'category':
				return <Categories/>
			case 'menu':
				return <AddMenu/>
			default:
				return null;
		}
	};

	return (
		<div className="create-menu-page">
            <Navbar />
			<div className="create-menu-container">
				<div className="create-menu-tabs" role="tablist" aria-label="Create Menu Tabs">
					{TABS.map((tab) => (
						<button
							key={tab.key}
							type="button"
							role="tab"
							aria-selected={activeTab === tab.key}
							className={`create-menu-tab ${activeTab === tab.key ? 'active' : ''}`}
							onClick={() => setActiveTab(tab.key)}
						>
							{tab.label}
						</button>
					))}
				</div>

				<div className="create-menu-content" role="tabpanel">
					{renderContent()}
				</div>
			</div>
		</div>
	);
};

export default CreateMenu;
